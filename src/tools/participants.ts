import { z } from 'zod';
import { server } from '../server.js';
import limesurveyAPI from '../services/limesurvey-api.js';
import { logger } from '../utils/logger.js';
import { ensureWriteAllowed } from '../utils/readonly-guard.js';
import { rc2ToolResult } from '../utils/rc2-status.js';

/**
 * Tool to add a participant to a survey
 * 
 * Corresponds to the add_participants method in LimeSurvey Remote API
 * Documentation: https://api.limesurvey.org/classes/remotecontrol-handle.html#method_add_participants
 * 
 * Adds a participant to a survey and returns the participant data with token
 */
server.tool(
  "addParticipant", 
  "Adds a participant to a survey",
  {
    surveyId: z.string().describe("The ID of the survey"),
    email: z.string().email().describe("Participant email address"),
    firstName: z.string().optional().describe("Optional: First name"),
    lastName: z.string().optional().describe("Optional: Last name"),
    language: z.string().optional().describe("Optional: Language code"),
    usesLeft: z.number().default(1).describe("Number of times the participant can access the survey"),
    validFrom: z.string().optional().describe("Optional: Valid from date (YYYY-MM-DD HH:mm:ss)"),
    validUntil: z.string().optional().describe("Optional: Valid until date (YYYY-MM-DD HH:mm:ss)")
  },
  async ({ surveyId, email, firstName, lastName, language, usesLeft, validFrom, validUntil }) => {
    const readonly = ensureWriteAllowed('addParticipant');
    if (readonly) {
      return readonly;
    }

    logger.info('Adding participant to survey', { surveyId, email });
    try {
      // Create participant data object
      const participantData: Record<string, any> = {
        email: email
      };
      
      // Add optional properties if provided
      if (firstName) participantData.firstname = firstName;
      if (lastName) participantData.lastname = lastName;
      if (language) participantData.language = language;
      if (usesLeft !== undefined) participantData.usesleft = usesLeft;
      if (validFrom) participantData.validfrom = validFrom;
      if (validUntil) participantData.validuntil = validUntil;
      
      const result = await limesurveyAPI.addParticipant(surveyId, participantData);
      logger.info('Successfully added participant', { surveyId, email, token: result?.token });
      return {
        content: [
          { 
            type: "text", 
            text: `Participant added to survey ID ${surveyId} successfully` 
          },
          {
            type: "text", 
            text: JSON.stringify(result, null, 2)
          }
        ]
      };
    } catch (error: any) {
      logger.error('Failed to add participant', { surveyId, email, error: error?.message });
      return {
        content: [{ 
          type: "text", 
          text: `Error adding participant: ${error?.message || 'Unknown error'}` 
        }],
        isError: true
      };
    }
  }
);

/**
 * Tool to list participants in a survey
 * 
 * Corresponds to the list_participants method in LimeSurvey Remote API
 * Documentation: https://api.limesurvey.org/classes/remotecontrol-handle.html#method_list_participants
 * 
 * Lists participants for a specific survey
 */
server.tool(
  "listParticipants",
  "Lists participants for a specific survey",
  {
    surveyId: z.string().describe("The ID of the survey"),
    start: z.number().default(0).describe("Starting participant index"),
    limit: z.number().default(10).describe("Number of participants to return"),
    unused: z.boolean().default(false).describe("Only show unused tokens"),
    attributes: z.array(z.string()).optional().describe("Optional: Array of attribute names to include")
  },
  async ({ surveyId, start, limit, unused, attributes }) => {
    logger.info('Listing participants', { surveyId, start, limit, unused });
    try {
      const participants = await limesurveyAPI.listParticipants(
        surveyId,
        start,
        limit,
        unused,
        attributes || false
      );
      logger.info('Successfully retrieved participants', { 
        surveyId, 
        count: Array.isArray(participants) ? participants.length : 0 
      });
      return {
        content: [
          { 
            type: "text", 
            text: `Participants for survey ${surveyId} retrieved successfully` 
          },
          {
            type: "text", 
            text: JSON.stringify(participants, null, 2)
          }
        ]
      };
    } catch (error: any) {
      logger.error('Failed to list participants', { surveyId, error: error?.message });
      return {
        content: [{ 
          type: "text", 
          text: `Error listing participants: ${error?.message || 'Unknown error'}` 
        }],
        isError: true
      };
    }
  }
);

/**
 * Tool to get participant properties
 * 
 * Corresponds to the get_participant_properties method in LimeSurvey Remote API
 * Documentation: https://api.limesurvey.org/classes/remotecontrol-handle.html#method_get_participant_properties
 * 
 * Returns properties of a single participant/token
 */
server.tool(
  "getParticipantProperties",
  "Gets properties of a specific participant/token",
  {
    surveyId: z.string().describe("The ID of the survey"),
    tokenId: z.string().describe("The token ID"),
    attributes: z.array(z.string()).optional().describe("Optional: Array of attribute names to include")
  },
  async ({ surveyId, tokenId, attributes }) => {
    logger.info('Getting participant properties', { surveyId, tokenId });
    try {
      const properties = await limesurveyAPI.getParticipantProperties(
        surveyId,
        tokenId,
        attributes || null
      );
      logger.info('Successfully retrieved participant properties', { surveyId, tokenId });
      return {
        content: [
          { 
            type: "text", 
            text: `Properties for participant token ${tokenId} retrieved successfully` 
          },
          {
            type: "text", 
            text: JSON.stringify(properties, null, 2)
          }
        ]
      };
    } catch (error: any) {
      logger.error('Failed to get participant properties', { surveyId, tokenId, error: error?.message });
      return {
        content: [{ 
          type: "text", 
          text: `Error retrieving participant properties: ${error?.message || 'Unknown error'}` 
        }],
        isError: true
      };
    }
  }
);

/**
 * Tool to add multiple participants to a survey at once
 * 
 * Corresponds to the add_participants method in LimeSurvey Remote API
 * Documentation: https://api.limesurvey.org/classes/remotecontrol-handle.html#method_add_participants
 * 
 * Returns information about the added participants
 */
server.tool(
    "addMultipleParticipants",
    "Adds multiple participants to a survey in one operation",
    {
      surveyId: z.string().describe("The ID of the survey"),
      participants: z.array(z.object({
        email: z.string().email().describe("Participant email address"),
        firstname: z.string().optional().describe("First name"),
        lastname: z.string().optional().describe("Last name"),
        language: z.string().optional().describe("Language code"),
        usesleft: z.number().optional().describe("Number of times the participant can access the survey"),
        validfrom: z.string().optional().describe("Valid from date (YYYY-MM-DD HH:mm:ss)"),
        validuntil: z.string().optional().describe("Valid until date (YYYY-MM-DD HH:mm:ss)")
      })).describe("Array of participant data objects"),
      createToken: z.boolean().default(true).describe("Whether to create tokens (default: true)")
    },
    async ({ surveyId, participants, createToken }) => {
      const readonly = ensureWriteAllowed('addMultipleParticipants');
      if (readonly) {
        return readonly;
      }

      logger.info('Adding multiple participants', { 
        surveyId, 
        participantCount: participants.length,
        createToken 
      });
      try {
        const result = await limesurveyAPI.addParticipants(surveyId, participants, createToken);
        logger.info('Successfully added multiple participants', { 
          surveyId, 
          addedCount: result.length 
        });
        return {
          content: [
            { 
              type: "text", 
              text: `${result.length} participants added to survey ID ${surveyId} successfully` 
            },
            {
              type: "text", 
              text: JSON.stringify(result, null, 2)
            }
          ]
        };
      } catch (error: any) {
        logger.error('Failed to add multiple participants', { 
          surveyId, 
          participantCount: participants.length,
          error: error?.message 
        });
        return {
          content: [{ 
            type: "text", 
            text: `Error adding participants: ${error?.message || 'Unknown error'}` 
          }],
          isError: true
        };
      }
    }
  );
  
  /**
   * Tool to list survey participants with advanced filtering options
   * 
   * Corresponds to the list_participants method in LimeSurvey Remote API with additional parameters
   * Documentation: https://api.limesurvey.org/classes/remotecontrol-handle.html#method_list_participants
   * 
   * Lists participants with pagination and filtering options
   */
  server.tool(
    "listFilteredParticipants",
    "Lists survey participants with advanced filtering options",
    {
      surveyId: z.string().describe("The ID of the survey"),
      start: z.number().default(0).describe("Starting participant index"),
      limit: z.number().default(10).describe("Number of participants to return"),
      unused: z.boolean().default(false).describe("Only show unused tokens"),
      attributes: z.array(z.string()).optional().describe("Optional: Array of attribute names to include"),
      conditions: z.record(z.string(), z.any()).optional().describe("Optional: Filter conditions (field name as key, value to filter by as value)")
    },
    async ({ surveyId, start, limit, unused, attributes, conditions }) => {
      logger.info('Listing filtered participants', { 
        surveyId, 
        start, 
        limit, 
        unused,
        conditions 
      });
      try {
        const participants = await limesurveyAPI.listParticipants(
          surveyId, 
          start, 
          limit, 
          unused, 
          attributes || false,
          conditions || {}
        );
        
        const countParticipants = Array.isArray(participants) ? participants.length : 0;
        logger.info('Successfully retrieved filtered participants', { 
          surveyId, 
          count: countParticipants 
        });
        
        return {
          content: [
            { 
              type: "text", 
              text: `Retrieved ${countParticipants} participants for survey ${surveyId}` 
            },
            {
              type: "text", 
              text: JSON.stringify(participants, null, 2)
            }
          ]
        };
      } catch (error: any) {
        logger.error('Failed to list filtered participants', { 
          surveyId, 
          error: error?.message 
        });
        return {
          content: [{ 
            type: "text", 
            text: `Error listing participants: ${error?.message || 'Unknown error'}` 
          }],
          isError: true
        };
      }
    }
  );
  
  /**
   * Tool to delete one or more participants from a survey
   * 
   * Corresponds to the delete_participants method in LimeSurvey Remote API
   * Documentation: https://api.limesurvey.org/classes/remotecontrol-handle.html#method_delete_participants
   * 
   * Returns the status of the delete operation
   */
  server.tool(
    "deleteParticipants",
    "Deletes one or more participants from a survey",
    {
      surveyId: z.string().describe("The ID of the survey"),
      tokens: z.array(z.string()).describe("Array of token IDs to delete"),
      confirmDeletion: z.literal(true).describe("Confirmation that you want to delete the participants (must be true)")
    },
    async ({ surveyId, tokens, confirmDeletion }) => {
      const readonly = ensureWriteAllowed('deleteParticipants');
      if (readonly) {
        return readonly;
      }

      logger.info('Attempting to delete participants', { 
        surveyId, 
        tokenCount: tokens.length 
      });
      
      if (!confirmDeletion) {
        logger.warn('Deletion not confirmed', { surveyId, tokenCount: tokens.length });
        return {
          content: [{ 
            type: "text", 
            text: "You must confirm deletion by setting confirmDeletion to true" 
          }],
          isError: true
        };
      }
      
      try {
        const result = await limesurveyAPI.deleteParticipants(surveyId, tokens);
        logger.info('Successfully deleted participants', { 
          surveyId, 
          tokenCount: tokens.length 
        });
        return {
          content: [
            { 
              type: "text", 
              text: `${tokens.length} participants deleted from survey ${surveyId}` 
            },
            {
              type: "text",
              text: JSON.stringify(result, null, 2)
            }
          ]
        };
      } catch (error: any) {
        logger.error('Failed to delete participants', { 
          surveyId, 
          tokenCount: tokens.length,
          error: error?.message 
        });
        return {
          content: [{ 
            type: "text", 
            text: `Error deleting participants: ${error?.message || 'Unknown error'}` 
          }],
          isError: true
        };
      }
    }
  );

/**
 * Tool to send invitations to survey participants.
 *
 * Wraps the invite_participants RemoteControl method:
 *   invite_participants($sessionKey, $iSurveyID, $aTokenIds = null, $bEmail = true, $continueOnError = false)
 */
server.tool(
  "inviteParticipants",
  "Sends invitations to survey participants",
  {
    surveyId: z.string().describe("The ID of the survey"),
    tokenIds: z.array(z.union([z.string(), z.number()])).optional().describe("Optional: specific token IDs to invite; omit to invite all eligible tokens"),
    sendEmail: z.boolean().default(true).describe("Whether to actually send emails (default: true)"),
    continueOnError: z.boolean().default(false).describe("Do not stop on first invalid participant")
  },
  async ({ surveyId, tokenIds, sendEmail, continueOnError }) => {
    const readonly = ensureWriteAllowed('inviteParticipants');
    if (readonly) {
      return readonly;
    }

    logger.info('Inviting participants', {
      surveyId,
      tokenIdsCount: tokenIds?.length ?? 'all',
      sendEmail,
      continueOnError
    });
    try {
      const result = await limesurveyAPI.inviteParticipants(
        surveyId,
        tokenIds ?? null,
        sendEmail,
        continueOnError
      );
      logger.info('Invitations sent', { surveyId });
      return {
        content: [
          {
            type: "text",
            text: `Invitations triggered for survey ${surveyId}`
          },
          {
            type: "text",
            text: JSON.stringify(result, null, 2)
          }
        ]
      };
    } catch (error: any) {
      logger.error('Failed to invite participants', { surveyId, error: error?.message });
      return {
        content: [
          {
            type: "text",
            text: `Error inviting participants: ${error?.message || 'Unknown error'}`
          }
        ],
        isError: true
      };
    }
  }
);

/**
 * Tool to send reminders to survey participants.
 *
 * Wraps the remind_participants RemoteControl method:
 *   remind_participants($sessionKey, $iSurveyID, $iMinDaysBetween = null, $iMaxReminders = null, $aTokenIds = false, $continueOnError = false)
 */
server.tool(
  "remindParticipants",
  "Sends reminders to survey participants",
  {
    surveyId: z.string().describe("The ID of the survey"),
    minDaysBetween: z.number().optional().describe("Optional: minimum days between reminders"),
    maxReminders: z.number().optional().describe("Optional: maximum number of reminders"),
    tokenIds: z.array(z.union([z.string(), z.number()])).optional().describe("Optional: specific token IDs to remind; omit to apply to all eligible tokens"),
    continueOnError: z.boolean().default(false).describe("Do not stop on first invalid participant")
  },
  async ({ surveyId, minDaysBetween, maxReminders, tokenIds, continueOnError }) => {
    const readonly = ensureWriteAllowed('remindParticipants');
    if (readonly) {
      return readonly;
    }

    logger.info('Sending participant reminders', {
      surveyId,
      minDaysBetween: minDaysBetween ?? 'default',
      maxReminders: maxReminders ?? 'default',
      tokenIdsCount: tokenIds?.length ?? 'all',
      continueOnError
    });
    try {
      const result = await limesurveyAPI.remindParticipants(
        surveyId,
        minDaysBetween ?? null,
        maxReminders ?? null,
        tokenIds ?? null,
        continueOnError
      );
      logger.info('Reminders sent', { surveyId });
      return {
        content: [
          {
            type: "text",
            text: `Reminders triggered for survey ${surveyId}`
          },
          {
            type: "text",
            text: JSON.stringify(result, null, 2)
          }
        ]
      };
    } catch (error: any) {
      logger.error('Failed to send reminders', { surveyId, error: error?.message });
      return {
        content: [
          {
            type: "text",
            text: `Error sending reminders: ${error?.message || 'Unknown error'}`
          }
        ],
        isError: true
      };
    }
  }
);


/**
 * Updates one participant (set_participant_properties). Dates validfrom/validuntil
 * are UTC "YYYY-MM-DD HH:MM:SS"; the tid cannot be changed.
 */
server.tool(
  "setParticipantProperties",
  "Updates fields of one survey participant, found by token ID or by query properties (e.g. {\"token\": \"abc\"})",
  {
    surveyId: z.string().describe("The ID of the survey"),
    tokenQuery: z
      .union([z.number().int().positive(), z.record(z.string(), z.any())])
      .describe("Participant token ID (tid) or an object of properties that matches exactly one participant"),
    properties: z.record(z.string(), z.any()).describe("Participant fields to set, e.g. email, firstname, validuntil, attribute_1")
  },
  async ({ surveyId, tokenQuery, properties }) => {
    const readonly = ensureWriteAllowed('setParticipantProperties');
    if (readonly) {
      return readonly;
    }

    logger.info('Setting participant properties', { surveyId, tokenQuery, fields: Object.keys(properties) });
    try {
      const result = await limesurveyAPI.setParticipantProperties(surveyId, tokenQuery, properties);
      logger.info('Participant properties set', { surveyId, tokenQuery });
      return rc2ToolResult(`Participant updated in survey ${surveyId}`, result);
    } catch (error: any) {
      logger.error('Failed to set participant properties', { error: error?.message });
      return {
        content: [{ type: 'text', text: `Error: failed to set participant properties: ${error?.message || 'Unknown error'}` }],
        isError: true
      };
    }
  }
);

/**
 * Sends registration emails (mail_registered_participants). By default LimeSurvey mails
 * participants not yet invited/reminded/completed and within their validity dates.
 */
server.tool(
  "mailRegisteredParticipants",
  "Sends registration emails to registered survey participants (sends real emails)",
  {
    surveyId: z.string().describe("The ID of the survey"),
    conditions: z
      .record(z.string(), z.any())
      .optional()
      .describe("Optional: replace the default conditions, e.g. {\"tid\": \"2\"} or {\"tid\": [\"IN\", \"2\", \"3\"]}"),
    confirmSend: z.literal(true).describe("Confirmation that emails should be sent (must be true)")
  },
  async ({ surveyId, conditions }) => {
    const readonly = ensureWriteAllowed('mailRegisteredParticipants');
    if (readonly) {
      return readonly;
    }

    logger.info('Mailing registered participants', { surveyId, conditions });
    try {
      const result = await limesurveyAPI.mailRegisteredParticipants(surveyId, conditions ?? {});
      logger.info('Registration emails triggered', { surveyId });
      // Success also carries a status ("N left to send"), so the raw result is returned as is.
      return {
        content: [
          { type: "text", text: `Registration emails triggered for survey ${surveyId}` },
          { type: "text", text: JSON.stringify(result, null, 2) }
        ]
      };
    } catch (error: any) {
      logger.error('Failed to mail registered participants', { error: error?.message });
      return {
        content: [{ type: 'text', text: `Error: failed to mail registered participants: ${error?.message || 'Unknown error'}` }],
        isError: true
      };
    }
  }
);

/**
 * Imports participants into the central participant database (cpd_importParticipants).
 */
server.tool(
  "cpdImportParticipants",
  "Imports participants into the central participant database (CPDB); attributes must already exist in CPDB",
  {
    participants: z
      .array(z.record(z.string(), z.any()))
      .min(1)
      .describe("Participants, e.g. [{\"email\": \"a@example.com\", \"firstname\": \"A\", \"lastname\": \"B\"}]; optional participant_id must be a UUID"),
    update: z.boolean().default(false).describe("Update existing participants (they keep their owner)")
  },
  async ({ participants, update }) => {
    const readonly = ensureWriteAllowed('cpdImportParticipants');
    if (readonly) {
      return readonly;
    }

    logger.info('Importing participants into CPDB', { count: participants.length, update });
    try {
      const result = await limesurveyAPI.cpdImportParticipants(participants, update);
      logger.info('CPDB import done', { result });
      return rc2ToolResult(`CPDB import finished for ${participants.length} participants`, result);
    } catch (error: any) {
      logger.error('Failed to import participants into CPDB', { error: error?.message });
      return {
        content: [{ type: 'text', text: `Error: failed to import participants into CPDB: ${error?.message || 'Unknown error'}` }],
        isError: true
      };
    }
  }
);

logger.info("Participants tools registered!");
