import test from 'node:test';
import assert from 'node:assert/strict';
import { rc2ToolResult } from '../utils/rc2-status.js';

test('rc2ToolResult flags string and object status payloads as errors', () => {
  const ok = rc2ToolResult('Found 1 quotas', [{ id: 1 }]);
  assert.equal((ok as { isError?: boolean }).isError, undefined);
  assert.equal(ok.content[0].text, 'Found 1 quotas');

  const denied = rc2ToolResult('x', { status: 'No permission', error_code: 'ERR_NO_PERMISSION' });
  assert.equal(denied.isError, true);
  assert.match(denied.content[0].text, /No permission/);

  const invalid = rc2ToolResult('x', { status: { email: ['Invalid email'] } });
  assert.equal(invalid.isError, true);
  assert.match(invalid.content[0].text, /Invalid email/);
});

test('client wrappers call the RC2 methods with the PHP parameter order', async () => {
  process.env.LIMESURVEY_API_URL =
    process.env.LIMESURVEY_API_URL || 'http://example.invalid/remotecontrol';
  const { default: api } = (await import('../services/limesurvey-api.js')) as { default: any };

  const calls: Array<[string, any[]]> = [];
  const originals = { request: api.request, getSessionKey: api.getSessionKey };
  api.getSessionKey = async () => 'KEY';
  api.request = async (method: string, params: any[]) => {
    calls.push([method, params]);
    return [];
  };

  try {
    await api.listQuotas(1);
    await api.listSurveyGroups();
    await api.listUsers(null, 'admin');
    await api.setParticipantProperties(1, { token: 'abc' }, { email: 'a@example.com' });
    await api.mailRegisteredParticipants(1);
    await api.cpdImportParticipants([{ email: 'a@example.com' }], true);
  } finally {
    api.request = originals.request;
    api.getSessionKey = originals.getSessionKey;
  }

  assert.deepEqual(calls, [
    ['list_quotas', ['KEY', 1]],
    ['list_survey_groups', ['KEY', null]],
    ['list_users', ['KEY', null, 'admin']],
    ['set_participant_properties', ['KEY', 1, { token: 'abc' }, { email: 'a@example.com' }]],
    ['mail_registered_participants', ['KEY', 1, {}]],
    ['cpd_importParticipants', ['KEY', [{ email: 'a@example.com' }], true]]
  ]);
});
