// Draft recipes. Cooked yields are estimates that have not been kitchen-tested.
import type { Text } from '@gymhage/contracts';
import type { RecipeSource } from '../domain/nutrition.ts';

const t = (en: string, so: string): Text => ({ en, so });
const i = (foodId: string, grams: number, swap: Text | null = null) => ({ foodId, grams, swap });

export const recipes: RecipeSource[] = [
  {
    id: 'canjeero', name: 'Canjeero', nameSo: 'Canjeero', cookedYieldGrams: 600, servingGrams: 150,
    ingredients: [i('wheat-flour', 200), i('sorghum-flour', 100, t('All wheat flour if sorghum is unavailable.', 'Bur qamadi oo keliya haddii haruur la waayo.')), i('yeast-dry', 4), i('sunflower-oil', 10)],
    steps: [t('Mix the flours and yeast with about 450 ml water.', 'Burka iyo khamiirka ku qas qiyaastii 450 ml biyo ah.'), t('Leave to ferment until bubbly.', 'U daa ilaa uu khamiiro.'), t('Cook thin rounds on a lightly oiled pan.', 'Birtaawo saliid yar leh ku dub.')],
  },
  {
    id: 'bean-stew', name: 'Bean stew', nameSo: 'Maraq digir', cookedYieldGrams: 560, servingGrams: 250,
    ingredients: [i('kidney-beans', 400, t('Adzuki beans work too (weights are for cooked beans).', 'Digirta cas yaryar sidoo kale waa ku habboon tahay (miisaanku waa digir la kariyay).')), i('sunflower-oil', 20), i('onion', 80), i('tomato', 100)],
    steps: [t('Soften the onion in the oil.', 'Basasha saliidda ku jilci.'), t('Add tomato, then the cooked beans, and simmer.', 'Yaanyada ku dar, kadib digirta la kariyay, oo tartiib u kari.')],
  },
  {
    id: 'rice-chicken', name: 'Rice with chicken', nameSo: 'Bariis iyo digaag', cookedYieldGrams: 1100, servingGrams: 350,
    ingredients: [i('rice-raw', 200), i('chicken-breast', 300, t('Beans cost less than chicken but give less protein.', 'Digirtu way ka jaban tahay digaagga laakiin borotiinkeedu waa ka yar yahay.')), i('sunflower-oil', 20), i('onion', 100), i('tomato', 100), i('carrot', 80)],
    steps: [t('Cook the chicken thoroughly (weight listed is cooked).', 'Digaagga si fiican u kari (miisaanka waa mid bisil).'), t('Fry the vegetables in the oil.', 'Khudaarta saliidda ku shiil.'), t('Add rice and water and cook covered.', 'Bariiska iyo biyaha ku dar oo dabool.')],
  },
  {
    id: 'oat-porridge', name: 'Oat porridge with banana', nameSo: 'Boorash iyo muus', cookedYieldGrams: 420, servingGrams: 420,
    ingredients: [i('oats-dry', 60), i('milk-whole', 300), i('banana', 100, t('Use dates or apple instead.', 'Timir ama tufaax ku beddel.'))],
    steps: [t('Simmer oats in milk, stirring.', 'Boorashka caanaha ku kari adigoo walaaqaya.'), t('Top with sliced banana.', 'Muus jarjaran dusha ka saar.')],
  },
  {
    id: 'lentil-soup', name: 'Lentil soup', nameSo: 'Maraq misir', cookedYieldGrams: 1000, servingGrams: 300,
    ingredients: [i('lentils-raw', 200), i('onion', 100), i('tomato', 150), i('carrot', 100), i('sunflower-oil', 15)],
    steps: [t('Fry the onion in the oil.', 'Basasha saliidda ku shiil.'), t('Add everything with water and simmer until soft.', 'Wax walba iyo biyo ku dar oo kari ilaa ay jilcaan.')],
  },
  {
    id: 'vegetable-eggs', name: 'Eggs with vegetables', nameSo: 'Ukun iyo khudaar', cookedYieldGrams: 300, servingGrams: 300,
    ingredients: [i('egg-raw', 150), i('tomato', 100), i('onion', 40), i('spinach', 50), i('sunflower-oil', 7)],
    steps: [t('Cook the vegetables in the oil.', 'Khudaarta saliidda ku kari.'), t('Add beaten eggs and cook through.', 'Ukunta la garaacay ku dar oo si fiican u bisil.')],
  },
  {
    id: 'tuna-pasta', name: 'Tuna pasta', nameSo: 'Baasto iyo tuuna', cookedYieldGrams: 900, servingGrams: 350,
    ingredients: [i('pasta-dry', 200), i('tuna-canned', 160), i('tomato', 300), i('onion', 80), i('sunflower-oil', 20)],
    steps: [t('Boil the pasta.', 'Baastada karkari.'), t('Make a sauce with onion, tomato and oil; add tuna.', 'Suugo ka samee basal, yaanyo iyo saliid; tuunada ku dar.'), t('Combine.', 'Isku qas.')],
  },
];
