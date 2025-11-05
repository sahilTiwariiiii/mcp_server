import axios from 'axios';
import { parse } from 'csv-parse/sync';
import fs from 'node:fs';
import path from 'node:path';

export type ODBusRecord = {
  idx: string;
  business_name: string | null;
  alt_business_name: string | null;
  business_sector: string | null;
  business_subsector: string | null;
  business_description: string | null;
  business_id_no: number | null;
  licence_number: number | null;
  licence_type: string | null;
  derived_NAICS: number | null;
  source_NAICS_primary: number | null;
  source_NAICS_secondary: number | null;
  NAICS_descr: string | null;
  NAICS_descr2: string | null;
  latitude: number | null;
  longitude: number | null;
  full_address: string | null;
  postal_code: string | null;
  unit: string | null;
  street_no: string | null;
  street_name: string | null;
  street_direction: string | null;
  street_type: string | null;
  city: string | null;
  prov_terr: string | null;
  total_no_employees: number | null;
  status: string | null;
  provider: string | null;
  geo_source: string | null;
  CSDUID: number | null;
  CSDNAME: string | null;
  PRUID: number | null;
};

export type DatasetSchemaField = {
  name: keyof ODBusRecord | string;
  type: string;
  description: string;
  unit?: string;
};

export type DatasetSchema = {
  datasetName: string;
  sourceLink: string;
  licenseTitle: string;
  licenseLink: string;
  fields: DatasetSchemaField[];
};

// Official ODBus v1 information
export const OFFICIAL_ODBUS_PAGE =
  'https://www150.statcan.gc.ca/n1/pub/21-26-0003/212600032023001-eng.htm';
export const OGL_CANADA = 'Open Government Licence – Canada';
export const OGL_LINK = 'https://open.canada.ca/en/open-government-licence-canada';

// If the official direct CSV/ZIP link is known, put it here; otherwise we fetch local copy as fallback
// We document that server prefers official source, and will fall back to local files in ODBus_v1_data.
export const LOCAL_DATA_DIR = path.resolve('ODBus_v1_data');
const LOCAL_ODBUS_CSV = path.join(LOCAL_DATA_DIR, 'ODBus_v1.csv');
const LOCAL_SCHEMA_CSV = path.join(LOCAL_DATA_DIR, 'ODBus-record-layout.csv');
const LOCAL_SOURCES_CSV = path.join(LOCAL_DATA_DIR, 'ODBus_Sources.csv');

let cache: { records: ODBusRecord[]; lastLoaded: number } | null = null;

export async function loadODBusRecords(): Promise<ODBusRecord[]> {
  if (cache && Date.now() - cache.lastLoaded < 5 * 60 * 1000) {
    return cache.records;
  }

  // Attempt to load from local CSV (fallback). In deployment, configure to download from official link and cache.
  const csvContent = fs.readFileSync(LOCAL_ODBUS_CSV, 'utf8');
  const rows: any[] = parse(csvContent, {
    columns: true,
    skip_empty_lines: true,
    relax_column_count: true,
    trim: true,
  });

  const records: ODBusRecord[] = rows.map((r) => ({
    idx: r.idx,
    business_name: nullify(r.business_name),
    alt_business_name: nullify(r.alt_business_name),
    business_sector: nullify(r.business_sector),
    business_subsector: nullify(r.business_subsector),
    business_description: nullify(r.business_description),
    business_id_no: toNumber(r.business_id_no),
    licence_number: toNumber(r.licence_number),
    licence_type: nullify(r.licence_type),
    derived_NAICS: toNumber(r.derived_NAICS),
    source_NAICS_primary: toNumber(r.source_NAICS_primary),
    source_NAICS_secondary: toNumber(r.source_NAICS_secondary),
    NAICS_descr: nullify(r.NAICS_descr),
    NAICS_descr2: nullify(r.NAICS_descr2),
    latitude: toNumber(r.latitude),
    longitude: toNumber(r.longitude),
    full_address: nullify(r.full_address),
    postal_code: nullify(r.postal_code),
    unit: nullify(r.unit),
    street_no: nullify(r.street_no),
    street_name: nullify(r.street_name),
    street_direction: nullify(r.street_direction),
    street_type: nullify(r.street_type),
    city: nullify(r.city),
    prov_terr: nullify(r.prov_terr),
    total_no_employees: toNumber(r.total_no_employees),
    status: nullify(r.status),
    provider: nullify(r.provider),
    geo_source: nullify(r.geo_source),
    CSDUID: toNumber(r.CSDUID),
    CSDNAME: nullify(r.CSDNAME),
    PRUID: toNumber(r.PRUID),
  }));

  cache = { records, lastLoaded: Date.now() };
  return records;
}

export function loadSchema(): DatasetSchema {
  const csvContent = fs.readFileSync(LOCAL_SCHEMA_CSV, 'utf8');
  const rows: any[] = parse(csvContent, { columns: true, skip_empty_lines: true });
  const fields: DatasetSchemaField[] = rows.map((r) => ({
    name: (r['Field name'] || '').trim(),
    type: (r['Data type'] || '').trim(),
    description: (r['Description'] || '').trim(),
  }));
  return {
    datasetName: 'Open Database of Businesses (ODBus) v1.0',
    sourceLink: OFFICIAL_ODBUS_PAGE,
    licenseTitle: OGL_CANADA,
    licenseLink: OGL_LINK,
    fields,
  };
}

export function loadSources(): any[] {
  const csvContent = fs.readFileSync(LOCAL_SOURCES_CSV, 'utf8');
  const rows: any[] = parse(csvContent, { columns: true, skip_empty_lines: true });
  return rows;
}

export type QueryParams = {
  province?: string; // two-letter code, e.g., ON, BC
  city?: string;
  sector?: string;
  naics?: number;
  limit?: number;
};

export function queryODBus(records: ODBusRecord[], params: QueryParams) {
  let results = records;
  const { province, city, sector, naics, limit } = params;

  if (province) {
    results = results.filter((r) => (r.prov_terr || '').toUpperCase() === province.toUpperCase());
  }
  if (city) {
    results = results.filter(
      (r) => (r.city || '').toLowerCase() === city.toLowerCase()
    );
  }
  if (sector) {
    results = results.filter(
      (r) => (r.business_sector || '').toLowerCase().includes(sector.toLowerCase())
    );
  }
  if (naics) {
    results = results.filter(
      (r) => r.derived_NAICS === naics || r.source_NAICS_primary === naics || r.source_NAICS_secondary === naics
    );
  }

  const MAX = 1000;
  if (!province && !city && !sector && !naics) {
    return {
      error: 'Your filter is too broad; please narrow by province, city, sector, or NAICS.',
      total: results.length,
      sample: results.slice(0, 5),
    };
  }

  const limited = results.slice(0, Math.min(limit ?? 100, MAX));
  return {
    total: results.length,
    returned: limited.length,
    data: limited.map((r) => normalizeRecord(r)),
  };
}

function normalizeRecord(r: ODBusRecord) {
  return {
    idx: r.idx,
    name: r.business_name,
    sector: r.business_sector,
    subsector: r.business_subsector,
    naics: {
      derived: r.derived_NAICS,
      primary: r.source_NAICS_primary,
      secondary: r.source_NAICS_secondary,
      descr: r.NAICS_descr,
      descr2: r.NAICS_descr2,
    },
    location: {
      latitude: r.latitude,
      longitude: r.longitude,
      address: r.full_address,
      postal_code: r.postal_code,
      city: r.city,
      province: r.prov_terr,
    },
    employees: r.total_no_employees,
    status: r.status,
    provider: r.provider,
    census: {
      csd_uid: r.CSDUID,
      csd_name: r.CSDNAME,
      pr_uid: r.PRUID,
    },
    units: {
      latitude: 'degrees',
      longitude: 'degrees',
      employees: 'count',
    },
  };
}

function nullify(x: any): string | null {
  if (x === undefined || x === null) return null;
  const s = String(x).trim();
  if (!s || s === '..') return null;
  return s;
}

function toNumber(x: any): number | null {
  if (x === undefined || x === null || x === '' || x === '..') return null;
  const n = Number(x);
  return Number.isFinite(n) ? n : null;
}