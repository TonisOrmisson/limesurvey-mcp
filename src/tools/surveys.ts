import { z } from 'zod';
import { server } from '../server.js';
import limesurveyAPI from '../services/limesurvey-api.js';
import { logger } from '../utils/logger.js';
import { ensureWriteAllowed } from '../utils/readonly-guard.js';
import { rc2ToolResult } from '../utils/rc2-status.js';




/**
 * Tool to find surveys by ID or name (including partial matches)
 * 
 * This tool uses the list_surveys method in the LimeSurvey Remote API 
 * and then filters and sorts the results based on the search criteria
 * Documentation: https://api.limesurvey.org/classes/remotecontrol-handle.html#method_list_surveys
 * 
 * Returns an array of matching surveys sorted by creation date (newest first)
 */
server.tool(
    "findSurvey",
    "Finds surveys by ID or name (partial matches allowed), sorted by newest first",
    {
      searchTerm: z.string().describe("Survey ID or partial/full survey name to search for"),
      limit: z.number().optional().default(10).describe("Maximum number of results to return")
    },
    async ({ searchTerm, limit }) => {
      logger.info('Finding surveys', { searchTerm, limit });
      try {
        // Get all surveys
        const allSurveys = await limesurveyAPI.listSurveys();
        
        if (!Array.isArray(allSurveys) || allSurveys.length === 0) {
          logger.info('No surveys found in system');
          return {
            content: [{ 
              type: "text", 
              text: "No surveys found in the system." 
            }]
          };
        }
        
        // Filter surveys by ID or title (case-insensitive)
        const searchTermLower = searchTerm.toLowerCase();
        let matchedSurveys = allSurveys.filter(survey => {
          // Match by ID (exact match)
          if (survey.sid && survey.sid.toString() === searchTerm) {
            return true;
          }
          
          // Match by title (contains, case-insensitive)
          if (survey.surveyls_title && 
              survey.surveyls_title.toLowerCase().includes(searchTermLower)) {
            return true;
          }
          
          return false;
        });
        
        // Sort by creation date (newest first)
        // LimeSurvey typically has 'created' or 'startdate' fields
        matchedSurveys.sort((a, b) => {
          // Try different date fields that might be present
          const dateA = a.created || a.startdate || a.datecreated || '0';
          const dateB = b.created || b.startdate || b.datecreated || '0';
          
          // Sort in reverse order (newest first)
          return dateB.localeCompare(dateA);
        });
        
        // Apply limit if specified
        if (limit && limit > 0) {
          matchedSurveys = matchedSurveys.slice(0, limit);
        }
        
        // Check if we found any matches
        if (matchedSurveys.length === 0) {
          logger.info('No matching surveys found', { searchTerm });
          return {
            content: [{ 
              type: "text", 
              text: `No surveys found matching '${searchTerm}'.` 
            }]
          };
        }
        
        logger.info('Successfully found matching surveys', { 
          searchTerm, 
          matchCount: matchedSurveys.length 
        });
        
        return {
          content: [
            { 
              type: "text", 
              text: `Found ${matchedSurveys.length} survey(s) matching '${searchTerm}' (showing newest first):` 
            },
            {
              type: "text", 
              text: JSON.stringify(matchedSurveys, null, 2)
            }
          ]
        };
      } catch (error: any) {
        logger.error('Failed to find surveys', { 
          searchTerm, 
          error: error?.message 
        });
        return {
          content: [{ 
            type: "text", 
            text: `Error finding surveys: ${error?.message || 'Unknown error'}` 
          }],
          isError: true
        };
      }
    }
  );

  
/**
 * Tool to list all surveys in LimeSurvey
 * 
 * Corresponds to the list_surveys method in LimeSurvey Remote API
 * Documentation: https://api.limesurvey.org/classes/remotecontrol-handle.html#method_list_surveys
 * 
 * Returns an array of all surveys that the authenticated user has permission to access
 * Each survey object contains basic information such as:
 * - sid (Survey ID)
 * - surveyls_title (Survey title)
 * - active (Whether the survey is active or not)
 */
server.tool(
  "listSurveys", 
  "Lists all surveys that the authenticated user has permission to access",
  async () => {
    logger.info('Listing all surveys');
    try {
      const surveys = await limesurveyAPI.listSurveys();
      logger.info('Successfully retrieved survey list', { 
        count: Array.isArray(surveys) ? surveys.length : 0 
      });
      return {
        content: [
          { 
            type: "text", 
            text: "List of surveys retrieved successfully" 
          },
          {
            type: "text", 
            text: JSON.stringify(surveys, null, 2)
          }
        ]
      };
    } catch (error: any) {
      logger.error('Failed to list surveys', { error: error?.message });
      return {
        content: [{ 
          type: "text", 
          text: `Error listing surveys: ${error?.message || 'Unknown error'}` 
        }],
        isError: true
      };
    }
 
  }
);

/**
 * Tool to get detailed properties of a specific survey in LimeSurvey
 * 
 * Corresponds to the get_survey_properties method in LimeSurvey Remote API
 * Documentation: https://api.limesurvey.org/classes/remotecontrol-handle.html#method_get_survey_properties
 * 
 * Returns an array with the survey properties for the requested survey
 * Properties include details about the survey settings, configuration, and metadata
 */
server.tool(
  "getSurveyProperties",
  "Gets detailed properties of a specific survey",
  {
    surveyId: z.string().describe("The ID of the survey to get properties for")
  },
  async ({ surveyId }) => {
    logger.info('Getting survey properties', { surveyId });
    try {
      const properties = await limesurveyAPI.getSurveyProperties(surveyId);
      logger.info('Successfully retrieved survey properties', { surveyId });
      return {
        content: [
          { 
            type: "text", 
            text: `Survey properties for survey ID ${surveyId} retrieved successfully` 
          },
          {
            type: "text", 
            text: JSON.stringify(properties, null, 2)
          }
        ]
      };
    } catch (error: any) {
      logger.error('Failed to get survey properties', { 
        surveyId, 
        error: error?.message 
      });
      return {
        content: [{ 
          type: "text", 
          text: `Error retrieving survey properties: ${error?.message || 'Unknown error'}` 
        }],
        isError: true
      };
    }
  }
);

/**
 * Tool to activate a survey
 * 
 * Corresponds to the activate_survey method in LimeSurvey Remote API
 * Documentation: https://api.limesurvey.org/classes/remotecontrol-handle.html#method_activate_survey
 * 
 * Activates a survey that is currently in inactive state
 */
server.tool(
  "activateSurvey",
  "Activates a survey that is currently inactive",
  {
    surveyId: z.string().describe("The ID of the survey to activate")
  },
  async ({ surveyId }) => {
    const readonly = ensureWriteAllowed('activateSurvey');
    if (readonly) {
      return readonly;
    }

    logger.info('Activating survey', { surveyId });
    try {
      const result = await limesurveyAPI.activateSurvey(surveyId);
      logger.info('Successfully activated survey', { surveyId });
      return {
        content: [
          { 
            type: "text", 
            text: `Survey ID ${surveyId} activated successfully` 
          },
          {
            type: "text", 
            text: JSON.stringify(result, null, 2)
          }
        ]
      };
    } catch (error: any) {
      logger.error('Failed to activate survey', { 
        surveyId, 
        error: error?.message 
      });
      return {
        content: [{ 
          type: "text", 
          text: `Error activating survey: ${error?.message || 'Unknown error'}` 
        }],
        isError: true
      };
    }
  }
);

/**
 * Tool to get survey language properties
 * 
 * Corresponds to the get_language_properties method in LimeSurvey Remote API
 * Documentation: https://api.limesurvey.org/classes/remotecontrol-handle.html#method_get_language_properties
 * 
 * Returns survey language specific properties
 */
server.tool(
  "getSurveyLanguageProperties",
  "Gets language specific properties for a survey",
  {
    surveyId: z.string().describe("The ID of the survey"),
    language: z.string().describe("The language code")
  },
  async ({ surveyId, language }) => {
    logger.info('Getting survey language properties', { surveyId, language });
    try {
      const properties = await limesurveyAPI.getLanguageProperties(surveyId, language);
      logger.info('Successfully retrieved survey language properties', { 
        surveyId, 
        language 
      });
      return {
        content: [
          { 
            type: "text", 
            text: `Language properties for survey ID ${surveyId} (${language}) retrieved successfully` 
          },
          {
            type: "text", 
            text: JSON.stringify(properties, null, 2)
          }
        ]
      };
    } catch (error: any) {
      logger.error('Failed to get survey language properties', { 
        surveyId, 
        language, 
        error: error?.message 
      });
      return {
        content: [{ 
          type: "text", 
          text: `Error retrieving language properties: ${error?.message || 'Unknown error'}` 
        }],
        isError: true
      };
    }
  }
);

/**
 * Tool to get available site languages
 * 
 * Corresponds to the get_site_settings method in LimeSurvey Remote API
 * Documentation: https://api.limesurvey.org/classes/remotecontrol-handle.html#method_get_site_settings
 * 
 * Returns available site languages
 */
server.tool(
  "getAvailableLanguages",
  "Gets available languages in the LimeSurvey installation",
  async () => {
    logger.info('Getting available languages');
    try {
      let languages: string[] = [];
      const raw = await limesurveyAPI.getSiteSetting('availablelanguages');

      logger.info('Raw availablelanguages setting received', {
        type: typeof raw
      });

      if (Array.isArray(raw)) {
        languages = raw.map(String);
      } else if (typeof raw === 'string') {
        // Try JSON first (some installations store JSON here)
        try {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed)) {
            languages = parsed.map(String);
          } else {
            languages = String(raw)
              .split(/[,\s]+/)
              .filter(Boolean);
          }
        } catch {
          languages = String(raw)
            .split(/[,\s]+/)
            .filter(Boolean);
        }
      } else if (raw && typeof raw === 'object' && 'availablelanguages' in raw) {
        // Backwards‑compatibility with previous (incorrect) client shape
        const value = (raw as any).availablelanguages;
        if (typeof value === 'string') {
          try {
            const parsed = JSON.parse(value);
            if (Array.isArray(parsed)) {
              languages = parsed.map(String);
            }
          } catch {
            languages = String(value)
              .split(/[,\s]+/)
              .filter(Boolean);
          }
        }
      }

      logger.info('Parsed available languages', { languageCount: languages.length });
      
      return {
        content: [
          { 
            type: "text", 
            text: `Available languages in LimeSurvey: ${languages.join(', ')}` 
          },
          {
            type: "text", 
            text: JSON.stringify(raw, null, 2)
          }
        ]
      };
    } catch (error: any) {
      logger.error('Failed to get available languages', { 
        error: error?.message 
      });
      return {
        content: [{ 
          type: "text", 
          text: `Error retrieving available languages: ${error?.message || 'Unknown error'}` 
        }],
        isError: true
      };
    }
  }
);

/**
 * Tool to get survey languages
 *
 * This LimeSurvey instance does not expose the get_survey_languages
 * RemoteControl method in its remotecontrol_handle.php. Instead we derive
 * the languages from survey properties (language + additional_languages).
 */
server.tool(
  "getSurveyLanguages",
  "Gets available languages for a specific survey",
  {
    surveyId: z.string().describe("The ID of the survey")
  },
  async ({ surveyId }) => {
    logger.info('Getting survey languages', { surveyId });
    try {
      // This LimeSurvey instance does not expose get_survey_languages in RemoteControl;
      // derive languages from survey properties instead.
      const props = await limesurveyAPI.getSurveyProperties(surveyId, ['language', 'additional_languages']);
      const baseLang = props?.language ? String(props.language) : null;
      const additional = props?.additional_languages
        ? String(props.additional_languages)
            .split(/\s+/)
            .filter(Boolean)
        : [];
      const languages = [
        ...(baseLang ? [baseLang] : []),
        ...additional
      ];

      logger.info('Successfully derived survey languages', {
        surveyId,
        languageCount: languages.length
      });
      return {
        content: [
          { 
            type: "text", 
            text: `Languages for survey ID ${surveyId}: ${languages.join(', ')}` 
          }
        ]
      };
    } catch (error: any) {
      logger.error('Failed to get survey languages', { 
        surveyId, 
        error: error?.message 
      });
      return {
        content: [{ 
          type: "text", 
          text: `Error retrieving survey languages: ${error?.message || 'Unknown error'}` 
        }],
        isError: true
      };
    }
  }
);

/** 
 * Tool to get the survey field map (question code → SGQA mapping)
 *
 * Corresponds to the get_fieldmap method in LimeSurvey Remote API
 * Documentation: https://api.limesurvey.org/classes/remotecontrol-handle.html#method_get_fieldmap
 */
server.tool(
  "getFieldMap",
  "Gets the field map for a survey (question code to SGQA mapping)",
  {
    surveyId: z.string().describe("The ID of the survey"),
    language: z.string().optional().describe("Optional: language code for labels")
  },
  async ({ surveyId, language }) => {
    logger.info('Getting field map', { surveyId, language: language || 'default' });
    try {
      const fieldMap = await limesurveyAPI.getFieldMap(surveyId, language || null);
      const count = fieldMap ? Object.keys(fieldMap).length : 0;
      return {
        content: [
          { type: "text", text: `Retrieved field map for survey ${surveyId} with ${count} entries` },
          { type: "text", text: JSON.stringify(fieldMap, null, 2) }
        ]
      };
    } catch (error: any) {
      logger.error('Failed to get field map', { surveyId, error: error?.message });
      return {
        content: [{ type: "text", text: `Error retrieving field map: ${error?.message || 'Unknown error'}` }],
        isError: true
      };
    }
  }
);

/**
 * Lists survey groups (list_survey_groups). Admins may pass a username;
 * without it they get all groups, other users get their own groups.
 */
server.tool(
  "listSurveyGroups",
  "Lists survey groups visible to the API user (admins may filter by owner username)",
  {
    username: z.string().optional().describe("Optional: owner username (admins only)")
  },
  async ({ username }) => {
    logger.info('Listing survey groups', { username: username || 'all' });
    try {
      const result = await limesurveyAPI.listSurveyGroups(username || null);
      const count = Array.isArray(result) ? result.length : 0;
      logger.info('Listed survey groups', { count });
      return rc2ToolResult(`Found ${count} survey groups`, result);
    } catch (error: any) {
      logger.error('Failed to list survey groups', { error: error?.message });
      return {
        content: [{ type: 'text', text: `Error: failed to list survey groups: ${error?.message || 'Unknown error'}` }],
        isError: true
      };
    }
  }
);

/**
 * Lists administration users (list_users). Requires super admin permission.
 */
server.tool(
  "listUsers",
  "Lists LimeSurvey administration users (requires super admin); optionally one user by ID or username",
  {
    uid: z.number().int().positive().optional().describe("Optional: user ID"),
    username: z.string().optional().describe("Optional: username")
  },
  async ({ uid, username }) => {
    logger.info('Listing users', { uid, username });
    try {
      const result = await limesurveyAPI.listUsers(uid ?? null, username || null);
      const count = Array.isArray(result) ? result.length : 0;
      logger.info('Listed users', { count });
      return rc2ToolResult(`Found ${count} users`, result);
    } catch (error: any) {
      logger.error('Failed to list users', { error: error?.message });
      return {
        content: [{ type: 'text', text: `Error: failed to list users: ${error?.message || 'Unknown error'}` }],
        isError: true
      };
    }
  }
);

/**
 * Lists the names of site settings (get_available_site_settings). Super admin only.
 * Values are not exposed: get_site_settings can return secrets such as SMTP passwords.
 */
server.tool(
  "getAvailableSiteSettings",
  "Lists the names of the LimeSurvey site settings (requires super admin)",
  {},
  async () => {
    logger.info('Listing available site settings');
    try {
      const result = await limesurveyAPI.getAvailableSiteSettings();
      const count = Array.isArray(result) ? result.length : 0;
      logger.info('Listed available site settings', { count });
      return rc2ToolResult(`Found ${count} site settings`, result);
    } catch (error: any) {
      logger.error('Failed to list available site settings', { error: error?.message });
      return {
        content: [{ type: 'text', text: `Error: failed to list available site settings: ${error?.message || 'Unknown error'}` }],
        isError: true
      };
    }
  }
);

logger.info("Surveys tools registered!");
