import assert from 'node:assert/strict';
import { buildSeedanceNzImageBody, parseSeedanceNzImageStatus, parseSeedanceNzImageSubmission, seedanceNzImageSubmitUrl } from '../src/seedanceNzImageApi';

const longPrompt = '一只猫'.repeat(2000);
const body = buildSeedanceNzImageBody({
  model: 'dola-seedream-5.5-t2i', prompt: longPrompt, width: 1366, height: 2048,
  imageUrls: ['https://cdn.example/ref.png'],
});
assert.equal(body.model, 'dola-seedream-5.5-i2i');
assert.equal(body.prompt, longPrompt);
assert.deepEqual(body.images, ['https://cdn.example/ref.png']);
assert.deepEqual(body.metadata, { width: 1366, height: 2048, output_format: 'jpeg' });
assert.equal(seedanceNzImageSubmitUrl('https://api.seedance.nz'), 'https://api.seedance.nz/v1/image/generations');
assert.equal(seedanceNzImageSubmitUrl('https://api.seedance.nz').includes('/v1/images/'), false);

const text = buildSeedanceNzImageBody({ model: 'dola-seedream-5.5-t2i', prompt: '一只猫', width: 1024, height: 1024, tier: '2K' });
assert.equal(text.model, 'dola-seedream-5.5-t2i');
const textOnlyEditModel = buildSeedanceNzImageBody({ model: 'dola-seedream-5.5-i2i', prompt: '一只猫', width: 1366, height: 2048 });
assert.equal(textOnlyEditModel.model, 'dola-seedream-5.5-i2i');
assert.equal('images' in textOnlyEditModel, false);
assert.deepEqual(text.metadata, { resolution: '2k', output_format: 'jpeg' });

assert.equal(parseSeedanceNzImageSubmission({ id: 'task_1', task_id: 'task_1', status: 'queued' }), 'task_1');
const running = parseSeedanceNzImageStatus({ data: { status: 'IN_PROGRESS', progress: '50%' } });
assert.equal(running.status, 'running');
const done = parseSeedanceNzImageStatus({ data: { status: 'SUCCESS', result_url: 'https://cdn.example/out.png' } });
assert.equal(done.status, 'succeeded');
assert.equal(done.resultUrl, 'https://cdn.example/out.png');

console.log('seedance.nz image api checks passed');
