import { translate, type Translate } from '../../shared/messages/index.ts';
import { getSettings } from './settings.ts';

/** A text for a menu or a dialog, in the language of the app. A page has `useTranslate`. */
export const t: Translate = (key, values) => translate(getSettings().locale, key, values);
