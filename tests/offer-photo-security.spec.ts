import { test, expect } from '@playwright/test';
import { displayOfferPhoto, safeOfferPhoto } from '../src/offers/offerThumbnail';

test('unapproved Bonial photos stay private while existing retailer photos remain usable', () => {
  const bonial = 'https://content-media.bonial.biz/00000000-0000-4000-8000-000000000001/00000000-0000-4000-8000-000000000002.jpg';
  const kaufland = 'https://kaufland.media.schwarz/is/image/schwarz/milk?abc';
  const aldi = 'https://dm.emea.cms.aldi.cx/is/image/aldiprodeu/product/milk.jpg';
  expect(displayOfferPhoto(bonial)).toBeNull();
  expect(safeOfferPhoto(bonial)).toBeNull();
  for (const url of [kaufland, aldi]) {
    expect(displayOfferPhoto(url)).toBe(url);
    expect(safeOfferPhoto(url)).toBe(url);
  }
  expect(safeOfferPhoto('https://content-media.bonial.biz.evil.example/fake.jpg')).toBeNull();
});
