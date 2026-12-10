import { Logger } from '@nestjs/common';
import { CATALOG_FIXTURE_TEXT, FIXTURE_NOW, catalogFixture } from './catalog-fixture.spec';
import {
  MODEL_DEPRECATIONS_MAX_BYTES,
  ModelDeprecationCatalogService,
} from './model-deprecation-catalog.service';

const CATALOG_URL = 'http://localhost:8787/catalog.json';
const ok = (body: string = CATALOG_FIXTURE_TEXT, headers: Record<string, string> = {}) =>
  new Response(body, { status: 200, headers });
const notModified = () => new Response(null, { status: 304 });

describe('ModelDeprecationCatalogService', () => {
  let fetchSpy: jest.SpiedFunction<typeof fetch>;
  let warnSpy: jest.SpiedFunction<Logger['warn']>;
  let logSpy: jest.SpiedFunction<Logger['log']>;
  let service: ModelDeprecationCatalogService;

  beforeEach(() => {
    process.env.MODEL_DEPRECATIONS_URL = CATALOG_URL;
    fetchSpy = jest.spyOn(globalThis, 'fetch');
    warnSpy = jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
    logSpy = jest.spyOn(Logger.prototype, 'log').mockImplementation(() => undefined);
    service = new ModelDeprecationCatalogService();
  });

  afterEach(() => {
    jest.restoreAllMocks();
    jest.useRealTimers();
    delete process.env.MODEL_DEPRECATIONS_URL;
  });

  describe('before any catalogue is loaded', () => {
    it('has no data and finds nothing', () => {
      expect(service.hasData()).toBe(false);
      expect(service.find('openai', 'gpt-4o')).toBeNull();
    });
  });

  describe('refreshCatalog', () => {
    it('fetches the configured URL with a plain GET that says nothing about the install', async () => {
      fetchSpy.mockResolvedValue(ok());

      await expect(service.refreshCatalog()).resolves.toBe(true);

      expect(fetchSpy).toHaveBeenCalledTimes(1);
      const [url, init] = fetchSpy.mock.calls[0];
      expect(url).toBe(CATALOG_URL);
      expect(init?.method).toBeUndefined();
      expect(init?.body).toBeUndefined();
      expect(init?.headers).toBeUndefined();
      expect(init?.signal).toBeInstanceOf(AbortSignal);
      expect(service.hasData()).toBe(true);
      expect(logSpy).toHaveBeenCalledWith(
        'Model deprecation catalogue refreshed: 6 models, 4 providers',
      );
    });

    it.each([undefined, '', '   '])(
      'does not fetch at all while MODEL_DEPRECATIONS_URL is %p',
      async (value) => {
        if (value === undefined) delete process.env.MODEL_DEPRECATIONS_URL;
        else process.env.MODEL_DEPRECATIONS_URL = value;

        await expect(service.refreshCatalog()).resolves.toBe(false);

        expect(fetchSpy).not.toHaveBeenCalled();
        expect(service.hasData()).toBe(false);
        expect(warnSpy).not.toHaveBeenCalled();
      },
    );

    it('shares one request between concurrent callers', async () => {
      let release!: (response: Response) => void;
      fetchSpy.mockReturnValue(new Promise<Response>((resolve) => (release = resolve)));

      const first = service.refreshCatalog();
      const second = service.refreshCatalog();
      release(ok());

      await expect(Promise.all([first, second])).resolves.toEqual([true, true]);
      expect(fetchSpy).toHaveBeenCalledTimes(1);
    });

    it('sends the last ETag and keeps the copy on a 304', async () => {
      fetchSpy.mockResolvedValueOnce(ok(CATALOG_FIXTURE_TEXT, { etag: '"v1"' }));
      fetchSpy.mockResolvedValueOnce(notModified());

      await service.refreshCatalog();
      await expect(service.refreshCatalog()).resolves.toBe(false);

      expect(fetchSpy.mock.calls[1][1]?.headers).toEqual({ 'if-none-match': '"v1"' });
      expect(service.find('openai', 'gpt-4o', FIXTURE_NOW)?.level).toBe('imminent');
      expect(warnSpy).not.toHaveBeenCalled();
    });

    it('replaces the copy when the catalogue changes', async () => {
      const next = catalogFixture();
      next.models = next.models.filter((model) => model.model !== 'gpt-4o');
      fetchSpy.mockResolvedValueOnce(ok());
      fetchSpy.mockResolvedValueOnce(ok(JSON.stringify(next)));

      await service.refreshCatalog();
      expect(service.find('openai', 'gpt-4o', FIXTURE_NOW)).not.toBeNull();
      await service.refreshCatalog();

      expect(service.find('openai', 'gpt-4o', FIXTURE_NOW)).toBeNull();
    });

    it.each([
      [
        'a network error',
        () => Promise.reject(new Error('getaddrinfo ENOTFOUND')),
        'getaddrinfo ENOTFOUND',
      ],
      ['a thrown non-error', () => Promise.reject('offline'), 'offline'],
      [
        'an HTTP error',
        async () => new Response('nope', { status: 503 }),
        'the server answered 503',
      ],
      ['a body that is not JSON', async () => ok('<html>'), 'Unexpected token'],
      [
        'an unknown version',
        async () => ok(JSON.stringify({ version: 2 })),
        'unsupported version 2',
      ],
      [
        'an invalid document',
        async () => ok(JSON.stringify({ version: 1, providers: [] })),
        '"models" is not an array',
      ],
      [
        'an oversized response',
        async () => ok('{}', { 'content-length': String(MODEL_DEPRECATIONS_MAX_BYTES + 1) }),
        `the response is larger than ${MODEL_DEPRECATIONS_MAX_BYTES} bytes`,
      ],
    ])('keeps the last good copy after %s', async (_label, failure, reason) => {
      fetchSpy.mockResolvedValueOnce(ok(CATALOG_FIXTURE_TEXT, { etag: '"v1"' }));
      await service.refreshCatalog();
      fetchSpy.mockImplementationOnce(failure as () => Promise<Response>);

      await expect(service.refreshCatalog()).resolves.toBe(false);

      expect(service.find('openai', 'gpt-4o', FIXTURE_NOW)?.level).toBe('imminent');
      expect(warnSpy).toHaveBeenCalledTimes(1);
      expect(warnSpy.mock.calls[0][0]).toContain(reason);
      expect(warnSpy.mock.calls[0][0]).toContain('keeping the previous copy, retrying hourly');
    });

    it('cancels the body of an error answer', async () => {
      const cancel = jest.fn();
      fetchSpy.mockResolvedValue(new Response(new ReadableStream({ cancel }), { status: 503 }));

      await expect(service.refreshCatalog()).resolves.toBe(false);

      expect(cancel).toHaveBeenCalledTimes(1);
      expect(warnSpy.mock.calls[0][0]).toContain('the server answered 503');
    });

    it('says so when the first fetch fails and there is no copy to keep', async () => {
      fetchSpy.mockRejectedValue(new Error('connect ECONNREFUSED'));

      await expect(service.refreshCatalog()).resolves.toBe(false);

      expect(service.hasData()).toBe(false);
      expect(warnSpy).toHaveBeenCalledWith(
        'Model deprecation catalogue refresh failed (connect ECONNREFUSED); ' +
          'no copy loaded yet, retrying hourly',
      );
    });

    it('warns once per outage, and again for the next one', async () => {
      fetchSpy.mockRejectedValueOnce(new Error('down'));
      fetchSpy.mockRejectedValueOnce(new Error('down'));
      fetchSpy.mockResolvedValueOnce(ok());
      fetchSpy.mockRejectedValueOnce(new Error('down again'));

      await service.refreshCatalog();
      await service.refreshCatalog();
      expect(warnSpy).toHaveBeenCalledTimes(1);
      await service.refreshCatalog();
      await service.refreshCatalog();

      expect(warnSpy).toHaveBeenCalledTimes(2);
      expect(warnSpy.mock.calls[1][0]).toContain('down again');
    });

    it('keeps sending the ETag of the last good copy after a bad one', async () => {
      fetchSpy.mockResolvedValueOnce(ok(CATALOG_FIXTURE_TEXT, { etag: '"good"' }));
      fetchSpy.mockResolvedValueOnce(ok('{"version":9}', { etag: '"bad"' }));
      fetchSpy.mockResolvedValueOnce(notModified());

      await service.refreshCatalog();
      await service.refreshCatalog();
      await service.refreshCatalog();

      expect(fetchSpy.mock.calls[2][1]?.headers).toEqual({ 'if-none-match': '"good"' });
    });
  });
});
