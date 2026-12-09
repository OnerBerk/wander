import 'reflect-metadata';
import { IndexNowService } from '../indexnow.service';
import { HttpClientService } from '../../http-client/http-client.service';
import { setupUnitTest } from '../../test-utils/setup-unit-test';

const mockHttpClient = {
  post: jest.fn(),
};

describe('IndexNowService', () => {
  let service: IndexNowService;
  const originalNodeEnv = process.env.NODE_ENV;

  beforeAll(async () => {
    service = await setupUnitTest(IndexNowService, [{ provide: HttpClientService, useValue: mockHttpClient }]);
  });

  beforeEach(() => {
    process.env.NODE_ENV = 'production';
  });

  afterEach(() => {
    jest.clearAllMocks();
    process.env.NODE_ENV = originalNodeEnv;
  });

  it('posts the url list with the host, key and key location', async () => {
    mockHttpClient.post.mockResolvedValue(undefined);
    const urls = ['https://www.wandercity.fr/event/concert/a/1'];

    await service.notify(urls);

    expect(mockHttpClient.post).toHaveBeenCalledWith(
      'https://api.indexnow.org/indexnow',
      {
        host: 'www.wandercity.fr',
        key: '20998e0e90d94647a640b3adb6241a17',
        keyLocation: 'https://www.wandercity.fr/20998e0e90d94647a640b3adb6241a17.txt',
        urlList: urls,
      },
      10_000,
    );
  });

  it('sends at most 10 000 urls', async () => {
    mockHttpClient.post.mockResolvedValue(undefined);
    const urls = Array.from({ length: 10_005 }, (_, i) => `https://www.wandercity.fr/event/concert/a/${i}`);

    await service.notify(urls);

    const body = mockHttpClient.post.mock.calls[0][1] as { urlList: string[] };
    expect(body.urlList).toHaveLength(10_000);
  });

  it('sends nothing when the list is empty', async () => {
    await service.notify([]);

    expect(mockHttpClient.post).not.toHaveBeenCalled();
  });

  it('sends nothing outside production', async () => {
    process.env.NODE_ENV = 'development';

    await service.notify(['https://www.wandercity.fr/event/concert/a/1']);

    expect(mockHttpClient.post).not.toHaveBeenCalled();
  });

  it('never throws when the request fails', async () => {
    mockHttpClient.post.mockRejectedValue(new Error('429'));

    await expect(service.notify(['https://www.wandercity.fr/event/concert/a/1'])).resolves.toBeUndefined();
  });

  it('never throws when the request fails with a non-Error value', async () => {
    mockHttpClient.post.mockRejectedValue('timeout');

    await expect(service.notify(['https://www.wandercity.fr/event/concert/a/1'])).resolves.toBeUndefined();
  });
});
