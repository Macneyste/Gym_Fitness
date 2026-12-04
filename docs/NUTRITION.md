# Nutrition estimates (formula version `msj-1`)

Estimates for healthy adults, not prescriptions. **Not yet reviewed by a dietitian.**

- Resting energy (Mifflin et al., 1990): `10·kg + 6.25·cm − 5·age + 5` (male) or `− 161` (female).
- Maintenance: resting × 1.2 / 1.375 / 1.55 / 1.725 (sedentary, light, moderate, very active), rounded to 10 kcal.
- Goal: cutting −15%, bulking +10%, maintenance and general 0.
- A deficit never goes below the larger of resting energy and 1200 kcal (female) / 1500 kcal (male), and none is
  applied under BMI 18.5.
- Protein 1.6 g/kg (weight capped at the BMI 25 weight, at most 35% of energy); fat 30% of energy; rest carbohydrate.

## No target is given
Age outside 18-80, BMI under 17, or the user reports pregnancy, breastfeeding, eating-disorder concerns or a
condition needing individual care. That answer is not stored.

## Adjustments
Proposed only when all hold: target at least 14 days old; 8+ weigh-ins spanning 14+ days in the last 28; food
logged on 10+ of the last 14 days. Rate is a least-squares slope.
Cutting: above −0.1%/week → −100 kcal; below −1% → +150. Bulking: under +0.1% → +100; over +0.5% → −100.
Maintenance/general: beyond ±0.5% → 100 kcal the other way. Bounded by the floor and maintenance × 1.25.
The user accepts or declines (declining hides it for 7 days).

Limitation: a day counts as logged if it has any entry, even an incomplete one.

## Food data
USDA FoodData Central, SR Legacy (April 2018), public domain (CC0); each food keeps its `fdcId`.
Values describe US reference foods and local products will differ.
Recipes are computed from ingredient weights (oil included) divided over an estimated, untested cooked yield.
Each meal log stores the nutrient values at the time of logging.
