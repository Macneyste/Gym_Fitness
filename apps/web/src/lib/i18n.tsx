// [Somali, English]. The Somali text needs review by a professional translator.
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { Lang, Text } from '@gymhage/contracts';

const M = {
  home: ['Bogga hore', 'Home'], workout: ['Jimicsi', 'Workout'], progress: ['Horumar', 'Progress'], profile: ['Akoonka', 'Profile'],
  exercises: ['Jimicsiyada', 'Exercises'], skipNav: ['U bood nuxurka', 'Skip to content'], language: ['Luqadda', 'Language'],
  loading: ['Waa la soo rarayaa…', 'Loading…'], retry: ['Isku day mar kale', 'Try again'],
  offlineError: ['Lama gaari karo server-ka. Hubi internet-ka.', 'Cannot reach the server. Check your connection.'],
  genericError: ['Wax baa khaldamay.', 'Something went wrong.'], notFound: ['Boggan lama helin.', 'This page was not found.'],

  heroTitle: ['Jimicsi cad, xitaa adigoon tababare lahayn', 'Clear workouts, even without a coach'],
  heroText: ['Ogow maanta waxa aad samaynayso, sida loo sameeyo, inta set iyo nasasho, oo diiwaan geli horumarkaaga.', 'Know what to do today, how to do it, how many sets and how long to rest, and record your progress.'],
  getStarted: ['Bilow', 'Get started'], signIn: ['Soo gal', 'Sign in'], signOut: ['Ka bax', 'Sign out'], register: ['Samee akoon', 'Create account'],
  how: ['Sida ay u shaqayso', 'How it works'],
  how1: ['Dooro yoolkaaga, maalmaha iyo qalabka aad haysato.', 'Choose your goal, days and equipment.'],
  how2: ['Hel qorshe leh sababaha loo doortay.', 'Get a plan that explains why it was chosen.'],
  how3: ['Raac hagidda, diiwaan geli culayska iyo jeerarka.', 'Follow the guidance and record weight and reps.'],
  how4: ['Eeg horumarkaaga dhabta ah.', 'Review your actual progress.'],
  early: ['Nooc hore: habka offline-ka buuxa weli ma diyaarsana.', 'Early version: full offline use is not available yet.'],

  email: ['Email', 'Email'], password: ['Furaha sirta', 'Password'], newPassword: ['Fure cusub', 'New password'], name: ['Magaca', 'Name'],
  passwordHint: ['Ugu yaraan 10 xaraf.', 'At least 10 characters.'],
  forgot: ['Ma illowday furaha?', 'Forgot password?'], sendLink: ['Dir xiriiriyaha', 'Send reset link'], setPassword: ['Beddel furaha', 'Set password'],
  forgotSent: ['Haddii akoon jiro, fariin ayaa loo diray.', 'If an account exists, a message has been sent.'],
  resetDone: ['Furaha waa la beddelay. Hadda soo gal.', 'Password changed. You can sign in now.'],
  invalidEmail: ['Geli email sax ah.', 'Enter a valid email.'], required: ['Waa loo baahan yahay.', 'Required.'],
  badLogin: ['Email ama fure khaldan.', 'Email or password is incorrect.'],
  registerFailed: ['Akoon laguma samayn karo xogtan.', 'Could not register with these details.'],
  rateLimited: ['Isku dayo badan. Sug wax yar.', 'Too many attempts. Please wait.'],
  badToken: ['Xiriiriyahan wuu dhacay ama waa khaldan yahay.', 'This link is invalid or expired.'],

  onboarding: ['Aan diyaarinno qorshahaaga', 'Set up your plan'],
  whyAsk: ['Waxaan weydiinaynaa kaliya waxa loo baahan yahay si loo doorto jimicsiyo ku habboon.', 'We only ask what is needed to choose suitable exercises.'],
  adult: ['Waxaan ahay 18 jir ama ka weyn', 'I am 18 or older'],
  goal: ['Yoolka', 'Goal'], cutting: ['Dhimista baruurta', 'Cutting'], bulking: ['Kordhinta murqaha', 'Bulking'], maintenance: ['Ilaalinta miisaanka', 'Maintenance'], general: ['Taam-ahaan guud', 'General fitness'],
  experience: ['Khibradda', 'Experience'], beginner: ['Bilow', 'Beginner'], intermediate: ['Dhexe', 'Intermediate'],
  days: ['Maalmaha tababarka (2–4)', 'Training days (2–4)'], minutes: ['daqiiqo', 'min'], duration: ['Muddada kulanka', 'Session length'],
  equipment: ['Qalabka aad haysato', 'Available equipment'],
  bodyweight: ['Jirkaaga', 'Bodyweight'], dumbbell: ['Dumbbell', 'Dumbbells'], bench: ['Kursi (bench)', 'Bench'], barbell: ['Barbell iyo rack', 'Barbell and rack'], cable: ['Cable', 'Cable station'], machine: ['Mashiinno', 'Machines'],
  limits: ['Dhaqdhaqaaqyada aad rabto in laga reebo', 'Movements to leave out'],
  limitsWhy: ['Haddii dhaqdhaqaaq ku xanuujiyo ama dhakhtar kaa mamnuucay. Tani ma aha baaritaan caafimaad.', 'If a movement hurts or a clinician told you to avoid it. This is not a medical assessment.'],
  squat: ['Fadhiisasho', 'Squat'], hinge: ['Foorarsi sinta', 'Hip hinge'], lunge: ['Tallaabo', 'Lunge'], push: ['Riixid', 'Push'], overhead: ['Riixid madaxa korkiisa', 'Overhead press'], pull: ['Jiidid', 'Pull'], core: ['Caloosha', 'Core'],
  preview: ['Eeg qorshaha', 'Preview plan'], savePlan: ['Kaydi qorshahan', 'Save this plan'], yourPlan: ['Qorshahaaga', 'Your plan'], why: ['Sababta', 'Why this plan'],
  unfilled: ['Qalabkaaga lagama buuxin karo', 'No exercise fits your equipment for'],
  review: ['Qaab-dhismeedyadan weli khabiir ma dib u eegin.', 'These templates have not yet been reviewed by a qualified coach.'],
  pickDays: ['Dooro 2 ilaa 4 maalmood.', 'Pick 2 to 4 days.'], pickEquipment: ['Dooro ugu yaraan hal qalab.', 'Pick at least one item.'], confirmAdult: ['GymHage waxaa loogu talagalay dadka waaweyn oo keliya.', 'GymHage is for adults only.'],

  today: ['Maanta', 'Today'], welcome: ['Soo dhawow', 'Welcome'], start: ['Bilow jimicsiga', 'Start workout'], resume: ['Sii wad jimicsiga', 'Resume workout'],
  restDay: ['Maanta waa maalin nasasho', 'Today is a rest day'], restText: ['Nasashadu waa qayb ka mid ah qorshaha. Socod fudud waa ikhtiyaari.', 'Rest is part of the plan. An easy walk is optional.'],
  doneToday: ['Maanta waad dhammaysay. Shaqo fiican.', 'You have completed a workout today.'],
  noPlan: ['Weli qorshe ma lihid.', 'You do not have a plan yet.'], makePlan: ['Samee qorshe', 'Create a plan'],
  next: ['Kan xiga', 'Next workout'], thisWeek: ['7-dii maalmood ee u dambeeyay', 'Last 7 days'], ofPlanned: ['ee la qorsheeyay', 'planned'],
  estimate: ['qiyaastii', 'about'], editPlan: ['Beddel qorshaha', 'Edit plan'], history: ['Taariikhda', 'History'], plan: ['Qorshaha', 'Plan'], startThis: ['Bilow maalintan', 'Start this day'],
  sets: ['set', 'sets'], reps: ['Jeer', 'Reps'], rest: ['Nasasho', 'Rest'], seconds: ['ilbiriqsi', 'sec'],

  search: ['Raadi (Soomaali ama English)', 'Search (Somali or English)'], all: ['Dhammaan', 'All'], muscles: ['Muruqa', 'Muscle'], difficulty: ['Heerka', 'Difficulty'], noResults: ['Waxba lama helin.', 'No results.'],
  setup: ['Diyaar garow', 'Setup'], steps: ['Tallaabooyinka', 'Steps'], mistakes: ['Khaladaadka caadiga ah', 'Common mistakes'], breathing: ['Neefsashada', 'Breathing'], alternatives: ['Beddelaadyo', 'Alternatives'], secondary: ['Muruqyo kale', 'Secondary'],
  noMedia: ['Weli muuqaal la hubiyay ma jiro. Raac qoraalka.', 'No reviewed demonstration video yet. Follow the written guidance.'],
  notReviewed: ['Qoraal qabyo ah: khabiir weli ma dib u eegin.', 'Draft guidance: not yet reviewed by a qualified coach.'], source: ['Isha', 'Source'],

  elapsed: ['Waqtiga', 'Time'], pause: ['Hakad geli', 'Pause'], resumeShort: ['Sii wad', 'Resume'], paused: ['Waa la hakiyay', 'Paused'],
  set: ['Set', 'Set'], weight: ['Culays (kg)', 'Weight (kg)'], complete: ['Dhammee', 'Complete'], undo: ['Ka noqo', 'Undo'],
  warmup: ['Diirin', 'Warm-up'], addSet: ['Ku dar set', 'Add set'], needReps: ['Marka hore geli jeerarka.', 'Enter the reps first.'],
  previous: ['Markii hore', 'Last time'], suggested: ['Talo', 'Suggestion'], useWeight: ['Isticmaal', 'Use'],
  skip: ['Ka bood jimicsigan', 'Skip exercise'], unskip: ['Soo celi', 'Restore'], skipped: ['La booday', 'Skipped'], substitute: ['Beddel jimicsiga', 'Substitute'],
  note: ['Qoraal', 'Note'], effort: ['Sidee u ahayd?', 'How hard was it?'], easy: ['Fudud', 'Easy'], ok: ['Dhexdhexaad', 'Manageable'], hard: ['Adag', 'Hard'],
  pain: ['Xanuun ayaan dareemay', 'I felt pain'], painText: ['Jooji dhaqdhaqaaqan. Xanuunku horumar ma aha. Haddii uu sii socdo, la tasho xirfadle caafimaad.', 'Stop this movement. Pain is not progress. If it continues, see a health professional.'],
  howTo: ['Sida loo sameeyo', 'How to do it'], restTimer: ['Saacadda nasashada', 'Rest timer'], add15: ['+15 il', '+15 s'], less15: ['−15 il', '−15 s'], stopRest: ['Jooji', 'Stop'], restOver: ['Nasashadu way dhammaatay', 'Rest is over'],
  finish: ['Dhammee jimicsiga', 'Finish workout'], finishConfirm: ['Ma hubtaa inaad dhammaynayso? Kadib lama beddeli karo.', 'Finish now? It cannot be edited afterwards.'], discard: ['Tuur jimicsiga', 'Discard workout'], discardConfirm: ['Ma tuuraysaa jimicsigan?', 'Discard this workout?'], cancel: ['Maya', 'Cancel'], confirm: ['Haa', 'Confirm'],
  feedback: ['Fikrad ku saabsan kulanka', 'Session feedback'],
  summary: ['Soo koobid', 'Summary'], completedSets: ['Set la dhammeeyay', 'Completed sets'], actualDuration: ['Muddada dhabta ah', 'Actual duration'], skippedCount: ['La booday', 'Skipped'],
  synced: ['Waa la kaydiyay', 'Saved to your account'], pendingSync: ['Qalabkan ayaa lagu hayaa, wuxuu sugayaa internet', 'Saved on this device, waiting to sync'], saving: ['Waa la kaydinayaa…', 'Saving…'],
  conflict: ['Jimicsigan meel kale ayaa laga beddelay. Dooro nuqulka la hayn doono.', 'This workout changed elsewhere. Choose which copy to keep.'], keepMine: ['Hay kayga', 'Keep mine'], keepServer: ['Isticmaal kan server-ka', 'Use server copy'],
  syncFailed: ['Server-ku wuu diiday kaydinta.', 'The server rejected this save.'], signInAgain: ['Soo gal mar kale si loo kaydiyo.', 'Sign in again to sync.'],
  abandoned: ['La tuuray', 'Discarded'], completed: ['La dhammeeyay', 'Completed'], active: ['Socda', 'In progress'],

  noHistory: ['Weli jimicsi lama diiwaan gelin.', 'No workouts recorded yet.'],
  totalCompleted: ['Wadarta jimicsiyada la dhammeeyay', 'Completed workouts'], byExercise: ['Jimicsi kasta', 'By exercise'],
  needMore: ['Ugu yaraan laba kulan ayaa loo baahan yahay si loo muujiyo jaantus.', 'At least two sessions are needed to show a chart.'],
  topWeight: ['Culayska ugu sarreeya (kg)', 'Top weight (kg)'], totalReps: ['Wadarta jeerarka', 'Total reps'], date: ['Taariikh', 'Date'],
  unsyncedLogout: ['Waxaa jira xog aan weli la kaydin. Ka bixiddu way tirtiraysaa. Ma sii wadaa?', 'Some workout data has not synced. Signing out deletes it. Continue?'],
  changePassword: ['Beddel furaha sirta', 'Change password'], currentPassword: ['Furaha hadda', 'Current password'], saved: ['Waa la beddelay.', 'Updated.'],

  meals: ['Cunto', 'Meals'], target: ['Bartilmaameedka maalinta (qiyaas)', 'Daily target (estimate)'], setTarget: ['Xisaabi bartilmaameed', 'Calculate a target'], recalc: ['Dib u xisaabi', 'Recalculate'],
  targetWhy: ['Xogtan waxaa loo isticmaalaa qiyaasta tamarta oo keliya. Waa qiyaas, ma aha dammaanad.', 'These details are used only to estimate energy needs. It is an estimate, not a guarantee.'],
  sex: ['Jinsiga (qaacidada)', 'Sex (used by the formula)'], female: ['Dheddig', 'Female'], male: ['Lab', 'Male'], age: ['Da’da', 'Age'], height: ['Dhererka (cm)', 'Height (cm)'], bodyWeight: ['Miisaanka (kg)', 'Body weight (kg)'],
  activity: ['Dhaqdhaqaaqa maalinlaha', 'Daily activity'], sedentary: ['Fadhi badan', 'Mostly sitting'], light: ['Fudud', 'Light'], moderate: ['Dhexdhexaad', 'Moderate'], very: ['Aad u firfircoon', 'Very active'],
  care: ['Uur, naas-nuujin, walaac la xiriira cunto-cunidda, ama xaalad caafimaad ayaa i khuseysa', 'Pregnancy, breastfeeding, eating-disorder concerns, or a medical condition applies to me'],
  checkValues: ['Hubi tirooyinka (da’ 18–80).', 'Check the numbers (age 18–80).'],
  calculation: ['Sida loo xisaabiyay', 'How this was calculated'], calculatedOn: ['La xisaabiyay', 'Calculated'],
  kcal: ['kcal', 'kcal'], protein: ['Borotiin', 'Protein'], carbs: ['Karbohaydrayt', 'Carbs'], fat: ['Dufan', 'Fat'],
  accept: ['Aqbal', 'Accept'], decline: ['Diid', 'Decline'], proposal: ['Isbeddel la soo jeediyay', 'Suggested change'],
  allergies: ['Xasaasiyadda', 'Allergies'], allergiesWhy: ['Cuntooyinka ay ku jiraan waa la qarinayaa. Had iyo jeer hubi baakadda.', 'Foods containing these are hidden. Always check labels yourself.'],
  egg: ['Ukun', 'Egg'], milk: ['Caano', 'Milk'], fish: ['Kalluun', 'Fish'], gluten: ['Gluten', 'Gluten'], peanut: ['Laws', 'Peanut'], contains: ['Waxaa ku jira', 'Contains'],
  logFood: ['Diiwaan geli cunto', 'Log food'], food: ['Cunto ama recipe', 'Food or recipe'], recipes: ['Cuntooyinka la kariyo', 'Recipes'], foods: ['Cuntooyin', 'Foods'], choose: ['Dooro…', 'Choose…'],
  grams: ['Garaam', 'Grams'], mealSlot: ['Xilliga', 'Meal'], breakfast: ['Quraac', 'Breakfast'], lunch: ['Qado', 'Lunch'], dinner: ['Casho', 'Dinner'], snack: ['Cunto fudud', 'Snack'],
  add: ['Ku dar', 'Add'], remove: ['Tirtir', 'Remove'], eatenToday: ['Maanta la diiwaan geliyay', 'Logged today'], nothingLogged: ['Weli waxba lama diiwaan gelin.', 'Nothing logged yet.'],
  weekReview: ['Dib u eegista 7 maalmood', '7-day review'], daysLogged: ['Maalmo la diiwaan geliyay', 'Days logged'], avgLogged: ['Celceliska maalmaha la diiwaan geliyay', 'Average over logged days only'],
  servings: ['Qaybaha', 'Servings'], serving: ['Hal qayb', 'One serving'], ingredients: ['Maaddooyinka', 'Ingredients'], cookedYield: ['Miisaanka kadib karinta (qiyaas)', 'Cooked yield (estimate)'], method: ['Habka', 'Method'],
  estimated: ['Qiimayaasha waa qiyaaso aan jikada lagu tijaabin.', 'Values are estimates; recipes have not been kitchen-tested.'],
  weightLog: ['Miisaanka jirka', 'Body weight'], save: ['Kaydi', 'Save'], average7: ['Celceliska 7 maalmood', '7-day average'], weeklyChange: ['Isbeddelka toddobaadkii', 'Change per week'],
  needWeights: ['Isbeddelka waxaa loo baahan yahay ugu yaraan 8 cabbir oo 2 toddobaad ah.', 'A trend needs at least 8 weigh-ins over 2 weeks.'],
  checkIn: ['Qiimeynta toddobaadka', 'Weekly check-in'], adherence: ['Raacitaanka qorshaha', 'Adherence'], energy: ['Tamarta', 'Energy'], hunger: ['Gaajada', 'Hunger'], recovery: ['Soo kabashada', 'Recovery'], trainingDifficulty: ['Adkaanta tababarka', 'Training difficulty'],
  scale: ['1 = hooseeya, 5 = sarreeya', '1 = low, 5 = high'], goalNow: ['Yoolka hadda', 'Current goal'],
} satisfies Record<string, [string, string]>;

export type Key = keyof typeof M;
type Ctx = { lang: Lang; setLang: (l: Lang) => void; t: (k: Key) => string; tx: (v: Text) => string };
const I18n = createContext<Ctx | null>(null);

const stored = (): Lang => (localStorage.getItem('gymhage.lang') === 'en' ? 'en' : 'so');

export function I18nProvider({ children }: { children: ReactNode }) {
  const [lang, setLang] = useState<Lang>(stored);
  useEffect(() => {
    localStorage.setItem('gymhage.lang', lang);
    document.documentElement.lang = lang;
  }, [lang]);
  const value = useMemo<Ctx>(
    () => ({ lang, setLang, t: (k) => M[k][lang === 'so' ? 0 : 1], tx: (v) => v[lang] }),
    [lang],
  );
  return <I18n value={value}>{children}</I18n>;
}
export const useI18n = () => useContext(I18n)!;
