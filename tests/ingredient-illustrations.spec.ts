import { expect, test } from '@playwright/test';
import { productIllustrationKind } from '../src/shared/ProductIllustration';

test('recipe ingredients share specific shopping illustrations', () => {
  expect(productIllustrationKind('Black pepper')).toBe('blackPepper');
  expect(productIllustrationKind('Bell pepper')).toBe('pepper');
  expect(productIllustrationKind('Salt')).toBe('salt');
  expect(productIllustrationKind('Spinach')).toBe('spinach');
  expect(productIllustrationKind('Lemon')).toBe('lemon');
  expect(productIllustrationKind('Ramen noodles')).toBe('noodles');
});
