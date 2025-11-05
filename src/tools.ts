import { z } from 'zod';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { loadODBusRecords, queryODBus, loadSchema, loadSources } from './dataset.js';

function registerDescribeDataset(server: McpServer) {
  server.registerTool(
    'describe_dataset',
    {
      title: 'Describe ODBus dataset',
      description:
        'Explore the ODBus v1.0 dataset: fields, types, units, and official source links.',
    },
    async () => {
      const schema = loadSchema();
      const payload = {
        dataset: schema.datasetName,
        sourceLink: schema.sourceLink,
        license: {
          title: schema.licenseTitle,
          link: schema.licenseLink,
        },
        fields: schema.fields,
      };
      return {
        content: [{ type: 'text', text: JSON.stringify(payload) }],
        structuredContent: payload,
      };
    }
  );
}

const QueryInput = z.object({
  province: z.string().optional(),
  city: z.string().optional(),
  sector: z.string().optional(),
  naics: z.number().optional(),
  limit: z.number().int().positive().max(1000).optional(),
});
function registerQueryData(server: McpServer) {
  server.registerTool(
    'query_data',
    {
      title: 'Query businesses',
      description:
        'Filter ODBus v1.0 by province, city, sector, and/or NAICS; returns normalized JSON.',
      inputSchema: {
        province: z.string().optional(),
        city: z.string().optional(),
        sector: z.string().optional(),
        naics: z.number().optional(),
        limit: z.number().int().positive().max(1000).optional(),
      },
    },
    async ({ province, city, sector, naics, limit }) => {
      const all = await loadODBusRecords();
      const result = queryODBus(all, { province, city, sector, naics, limit });
      // If there was a friendly error, surface it
      if ((result as any).error) {
        const payload = result as any;
        return {
          content: [{ type: 'text', text: JSON.stringify(payload) }],
          structuredContent: payload,
          isError: true,
        };
      }
      const payload = result as any;
      return {
        content: [{ type: 'text', text: JSON.stringify(payload) }],
        structuredContent: payload,
      };
    }
  );
}

function registerGetMetadata(server: McpServer) {
  server.registerTool(
    'get_metadata',
    {
      title: 'Dataset metadata',
      description:
        'Return release info, license, providers list sample, and official links.',
    },
    async () => {
      const schema = loadSchema();
      const sources = loadSources();
      const payload = {
        dataset: schema.datasetName,
        release_date: '2023-11-28',
        lode: 'Linkable Open Data Environment (LODE)',
        sourceLink: schema.sourceLink,
        license: {
          title: schema.licenseTitle,
          link: schema.licenseLink,
        },
        providers_count: sources.length,
        providers_sample: sources.slice(0, 10),
      };
      return {
        content: [{ type: 'text', text: JSON.stringify(payload) }],
        structuredContent: payload,
      };
    }
  );
}

function registerGetDownloadLinks(server: McpServer) {
  server.registerTool(
    'get_download_links',
    {
      title: 'Download links',
      description:
        'Return official catalogue page and local dataset files available to the server.',
    },
    async () => {
      const payload = {
        official_page:
          'https://www150.statcan.gc.ca/n1/pub/21-26-0003/212600032023001-eng.htm',
        license: {
          title: 'Open Government Licence – Canada',
          link: 'https://open.canada.ca/en/open-government-licence-canada',
        },
        local_files: [
          'ODBus_v1_data/ODBus_v1.csv',
          'ODBus_v1_data/ODBus-record-layout.csv',
          'ODBus_v1_data/ODBus_Sources.csv',
        ],
      };
      return {
        content: [{ type: 'text', text: JSON.stringify(payload) }],
        structuredContent: payload,
      };
    }
  );
}

export function registerAllTools(server: McpServer) {
  registerDescribeDataset(server);
  registerQueryData(server);
  registerGetMetadata(server);
  registerGetDownloadLinks(server);
}