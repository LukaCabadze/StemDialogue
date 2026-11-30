import { splitInternalUrl } from './internal-link';

describe('splitInternalUrl', () => {
  it('keeps plain paths unchanged', () => {
    expect(splitInternalUrl('/projects/x/news')).toEqual({ path: '/projects/x/news', fragment: undefined });
  });

  it('splits the fragment off', () => {
    expect(splitInternalUrl('/projects/x#about')).toEqual({ path: '/projects/x', fragment: 'about' });
  });
});
