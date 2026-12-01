import config from '../../app.config.json';
import { togetherRecipes } from '../offers/togetherRecipes';
import type { FolderEntry } from './useFolderEntries';
import { publicUrl } from './recipeImport';

/** Resolve only Together's exact stable catalog URLs; never infer identity from title. */
export function catalogRecipeFor(entry: Pick<FolderEntry, 'recipe_source_url'>) {
  return togetherRecipes.find(recipe => entry.recipe_source_url === `${config.appUrl}#recipe-${recipe.id}`);
}
export function recipeImage(entry: Pick<FolderEntry, 'recipe_photo' | 'recipe_image_url' | 'recipe_source_url'>) {
  return entry.recipe_photo || (entry.recipe_image_url && publicUrl(entry.recipe_image_url)) || catalogRecipeFor(entry)?.image || '';
}
export function absoluteRecipeImage(path: string) { return path ? new URL(path, config.appUrl).href : ''; }
