// Starter content written for development. NOT reviewed by a qualified coach or a
// professional Somali translator: it is stored and displayed as "not_reviewed".
import type { Equipment, Exercise, Experience, Movement, Text } from '@gymhage/contracts';
import type { Template } from '../domain/plan.ts';

const t = (en: string, so: string): Text => ({ en, so });
const SOURCE = 'GymHage draft starter content';
const breathing = t('Breathe out as you push or pull; breathe in as you return.', 'Neefta saar markaad riixayso ama jiidayso; neefta qaado markaad soo celinayso.');

function ex(
  id: string, name: string, nameSo: string, movement: Movement, equipment: Equipment[], difficulty: Experience,
  primaryMuscles: string[], secondaryMuscles: string[], alternatives: string[], setup: Text, steps: Text[], mistakes: Text[],
): Exercise {
  return {
    id, name, nameSo, movement, equipment, difficulty, primaryMuscles, secondaryMuscles, alternatives, setup, steps, mistakes,
    breathing, reviewStatus: 'not_reviewed', source: SOURCE, version: 1,
  };
}

export const exercises: Exercise[] = [
  ex('bodyweight-squat', 'Bodyweight Squat', 'Fadhiisasho culays la’aan', 'squat', ['bodyweight'], 'beginner', ['quadriceps', 'glutes'], ['core'], ['goblet-squat'],
    t('Stand with feet about shoulder width apart, toes slightly out.', 'Istaag, cagaha u kala fogee qiyaasta garbaha, suulasha wax yar dibadda u jeedi.'),
    [t('Sit your hips down and back.', 'Sinta hoos iyo gadaal u dhig.'), t('Go as deep as stays comfortable with heels down.', 'Hoos u deg inta aad raaxo ku joogi karto adigoon cidhbaha kicin.'), t('Stand up by pushing through the whole foot.', 'Cagta oo dhan ku riix oo istaag.')],
    [t('Heels lifting off the floor.', 'Cidhbaha oo dhulka ka kaca.'), t('Knees collapsing inwards.', 'Jilbaha oo gudaha u soo dhacaya.')]),
  ex('goblet-squat', 'Goblet Squat', 'Fadhiisasho dumbbell', 'squat', ['dumbbell'], 'beginner', ['quadriceps', 'glutes'], ['core'], ['bodyweight-squat', 'leg-press'],
    t('Hold one dumbbell upright against your chest.', 'Hal dumbbell si toosan laabta ugu qabo.'),
    [t('Brace your middle.', 'Caloosha adkee.'), t('Sit down between your hips.', 'Si tartiib ah u fadhiiso.'), t('Stand up keeping the weight close.', 'Istaag adigoo culayska kuu dhow haynaya.')],
    [t('Letting the chest drop forward.', 'Laabta oo hore u foorarsata.')]),
  ex('leg-press', 'Leg Press', 'Riixidda lugaha (mashiin)', 'squat', ['machine'], 'beginner', ['quadriceps', 'glutes'], [], ['goblet-squat', 'bodyweight-squat'],
    t('Set the seat so your lower back stays on the pad. Place feet shoulder width on the platform.', 'Kursiga hagaaji si dhabarka hoose ugu dhegsanaado. Cagaha saar saxanka.'),
    [t('Release the safety handles.', 'Furo qabatooyinka badbaadada.'), t('Lower with control.', 'Si xakamaysan u soo dejiso.'), t('Press without snapping the knees straight.', 'Riix adigoon jilbaha si xoog ah u quflin.')],
    [t('Hips rolling off the seat.', 'Sinta oo kursiga ka kacda.'), t('Locking the knees hard.', 'Jilbaha oo si xoog ah loo qufla.')]),
  ex('barbell-squat', 'Barbell Back Squat', 'Fadhiisasho barbell', 'squat', ['barbell'], 'intermediate', ['quadriceps', 'glutes'], ['core', 'lower back'], ['goblet-squat', 'leg-press'],
    t('Use a rack with safety arms set. Rest the bar on your upper back.', 'Isticmaal rack leh birta badbaadada. Birta saar dhabarka sare.'),
    [t('Unrack and step back.', 'Birta ka qaad, gadaal u tallaabso.'), t('Brace and squat with control.', 'Adkee oo si xakamaysan u fadhiiso.'), t('Drive up and rack the bar.', 'Istaag kadibna birta meesheeda geli.')],
    [t('Training without safety arms.', 'Tababar la’aan birta badbaadada.')]),
  ex('glute-bridge', 'Glute Bridge', 'Kor u qaadista sinta', 'hinge', ['bodyweight'], 'beginner', ['glutes'], ['hamstrings'], ['dumbbell-rdl'],
    t('Lie on your back, knees bent, feet flat.', 'Dhabarka u jiifso, jilbaha laab, cagaha dhulka dhig.'),
    [t('Squeeze your glutes and lift the hips.', 'Murqaha dabada adkee oo sinta kor u qaad.'), t('Pause, then lower slowly.', 'Yara joogso, kadibna tartiib u soo dejiso.')],
    [t('Over-arching the lower back.', 'Dhabarka hoose oo aad loo qaloociyo.')]),
  ex('dumbbell-rdl', 'Dumbbell Romanian Deadlift', 'Foorarsiga dumbbell-ka (RDL)', 'hinge', ['dumbbell'], 'beginner', ['hamstrings', 'glutes'], ['lower back'], ['glute-bridge', 'barbell-rdl'],
    t('Stand holding dumbbells in front of your thighs, knees soft.', 'Istaag, dumbbell-lada bowdada hortooda ku qabo, jilbaha wax yar laab.'),
    [t('Push your hips back with a flat back.', 'Sinta gadaal u riix, dhabarkana toos u hay.'), t('Stop when you feel the hamstrings stretch.', 'Joogso markaad dareento kala-bixidda murqaha bowdada dambe.'), t('Bring hips forward to stand.', 'Sinta hore u keen oo istaag.')],
    [t('Rounding the back.', 'Dhabarka oo la qoofalo.'), t('Turning it into a squat.', 'In laga dhigo fadhiisasho.')]),
  ex('barbell-rdl', 'Barbell Romanian Deadlift', 'Foorarsiga barbell-ka (RDL)', 'hinge', ['barbell'], 'intermediate', ['hamstrings', 'glutes'], ['lower back'], ['dumbbell-rdl'],
    t('Hold the bar at your thighs, hands just outside your legs.', 'Birta bowdada ku qabo, gacmahaagu lugaha wax yar ha ka durugsanaadaan.'),
    [t('Hinge at the hips, bar close to the legs.', 'Sinta ka foorarso, birtuna lugaha ha u dhowaato.'), t('Return by driving hips forward.', 'Sinta hore u riix oo soo noqo.')],
    [t('Bar drifting away from the body.', 'Birta oo jirka ka fogaata.')]),
  ex('split-squat', 'Split Squat', 'Fadhiisasho hal lug hore', 'lunge', ['bodyweight'], 'beginner', ['quadriceps', 'glutes'], [], ['reverse-lunge'],
    t('Take a long stride and stay there. Hold a wall for balance if needed.', 'Hal tallaabo dheer qaad oo sidaas u joog. Haddii loo baahdo derbiga qabso.'),
    [t('Lower the back knee towards the floor.', 'Jilibka dambe dhulka u soo dhowee.'), t('Push through the front foot to rise.', 'Cagta hore ku riix oo kac.'), t('Do all reps, then swap legs. Count reps per leg.', 'Jeerarka dhammee, kadib lugta beddel. Lug kasta gooni u tiri.')],
    [t('Front heel lifting.', 'Cidhibta hore oo kacda.')]),
  ex('reverse-lunge', 'Reverse Lunge', 'Tallaabo gadaal ah', 'lunge', ['bodyweight'], 'beginner', ['quadriceps', 'glutes'], [], ['split-squat'],
    t('Stand tall with feet hip width.', 'Toos u istaag.'),
    [t('Step back and lower gently.', 'Gadaal u tallaabso oo tartiib u deg.'), t('Return to standing and switch sides.', 'Soo noqo oo dhinaca beddel.')],
    [t('Stepping on a narrow line and losing balance.', 'Cagaha oo hal xariiq la saaro oo dheelliga la waayo.')]),
  ex('push-up', 'Push-up', 'Riixitaan (push-up)', 'push', ['bodyweight'], 'beginner', ['chest', 'triceps'], ['shoulders', 'core'], ['incline-push-up', 'dumbbell-bench-press'],
    t('Hands slightly wider than shoulders, body in one line.', 'Gacmaha wax yar ka ballaari garbaha, jirkuna hal xariiq ha noqdo.'),
    [t('Lower your chest with control.', 'Laabta si xakamaysan u soo dejiso.'), t('Push the floor away.', 'Dhulka iska riix.')],
    [t('Hips sagging.', 'Sinta oo hoos u laalaada.')]),
  ex('incline-push-up', 'Incline Push-up', 'Push-up kor loo tiirsaday', 'push', ['bodyweight'], 'beginner', ['chest', 'triceps'], ['shoulders'], ['push-up'],
    t('Place hands on a stable, raised surface that will not slide.', 'Gacmaha saar meel sare oo adag oo aan siibanayn.'),
    [t('Keep your body in a line.', 'Jirka toos u hay.'), t('Lower to the edge, then press away.', 'Cirifka u soo dhowoow, kadib iska riix.')],
    [t('Using a surface that moves.', 'Isticmaalka shay dhaqaaqaya.')]),
  ex('dumbbell-bench-press', 'Dumbbell Bench Press', 'Riixidda laabta (dumbbell)', 'push', ['dumbbell', 'bench'], 'beginner', ['chest', 'triceps'], ['shoulders'], ['chest-press-machine', 'push-up'],
    t('Lie on a flat bench, feet on the floor, dumbbells at chest level.', 'Kursiga ku jiifso, cagaha dhulka dhig, dumbbell-lada laabta heerkeeda ku hay.'),
    [t('Press up over your chest.', 'Kor u riix laabta dusheeda.'), t('Lower slowly to chest level.', 'Tartiib u soo celi.')],
    [t('Elbows flared straight out.', 'Suxulada oo si toos ah dibadda loo kala bixiyo.')]),
  ex('chest-press-machine', 'Machine Chest Press', 'Mashiinka riixidda laabta', 'push', ['machine'], 'beginner', ['chest', 'triceps'], ['shoulders'], ['dumbbell-bench-press', 'push-up'],
    t('Set the seat so handles are level with mid-chest.', 'Kursiga hagaaji si qabatooyinku laabta dhexe ula siman yihiin.'),
    [t('Press forward without locking hard.', 'Hore u riix adigoon si xoog ah u quflin.'), t('Return with control.', 'Si xakamaysan u soo celi.')],
    [t('Shoulders rolling forward.', 'Garbaha oo hore u soo laabma.')]),
  ex('dumbbell-shoulder-press', 'Dumbbell Shoulder Press', 'Riixidda garbaha (dumbbell)', 'overhead', ['dumbbell'], 'beginner', ['shoulders', 'triceps'], ['core'], ['machine-shoulder-press'],
    t('Sit or stand tall with dumbbells at shoulder height.', 'Toos u fadhiiso ama u istaag, dumbbell-lada garbaha heerkooda ku hay.'),
    [t('Press overhead.', 'Madaxa korkiisa u riix.'), t('Lower to shoulder height.', 'Garbaha heerkooda ku soo celi.')],
    [t('Leaning back to move the weight.', 'Gadaal u foorarsi si culayska loo qaado.')]),
  ex('machine-shoulder-press', 'Machine Shoulder Press', 'Mashiinka riixidda garbaha', 'overhead', ['machine'], 'beginner', ['shoulders', 'triceps'], [], ['dumbbell-shoulder-press'],
    t('Set the seat so handles start near shoulder height.', 'Kursiga hagaaji si qabatooyinku garbaha uga bilowdaan.'),
    [t('Press up smoothly.', 'Si siman kor u riix.'), t('Lower with control.', 'Si xakamaysan u soo dejiso.')],
    [t('Arching away from the pad.', 'Dhabarka oo ka kaca barkinta.')]),
  ex('one-arm-row', 'One-arm Dumbbell Row', 'Jiidista hal gacan (dumbbell)', 'pull', ['dumbbell', 'bench'], 'beginner', ['back'], ['biceps'], ['seated-cable-row', 'lat-pulldown'],
    t('Support one hand and knee on a bench, back flat.', 'Hal gacan iyo jilib ku tiiri kursiga, dhabarka toos u hay.'),
    [t('Pull the dumbbell towards your hip.', 'Dumbbell-ka sinta xaggeeda u jiid.'), t('Lower fully. Count reps per arm.', 'Si buuxda u soo dejiso. Gacan kasta gooni u tiri.')],
    [t('Twisting the torso.', 'Jirka oo la maroojiyo.')]),
  ex('seated-cable-row', 'Seated Cable Row', 'Jiidista cable-ka adigoo fadhiya', 'pull', ['cable'], 'beginner', ['back'], ['biceps'], ['one-arm-row', 'lat-pulldown'],
    t('Sit tall, feet braced, arms extended.', 'Toos u fadhiiso, cagaha adkee, gacmaha fidi.'),
    [t('Pull the handle to your lower ribs.', 'Qabatada feeraha hoose u jiid.'), t('Return slowly.', 'Tartiib u celi.')],
    [t('Swinging the body.', 'Jirka oo la lulo.')]),
  ex('lat-pulldown', 'Lat Pulldown', 'Jiidista sare (lat pulldown)', 'pull', ['machine'], 'beginner', ['back'], ['biceps'], ['seated-cable-row', 'one-arm-row'],
    t('Secure your thighs under the pads and hold the bar wider than shoulders.', 'Bowdada barkinta hoosteeda geli, birtana ka ballaaran garbaha u qabo.'),
    [t('Pull the bar to your upper chest.', 'Birta laabta sare u jiid.'), t('Let it rise with control.', 'Si xakamaysan ha kor u aaddo.')],
    [t('Pulling behind the neck.', 'Qoorta gadaasheeda u jiidid.')]),
  ex('dead-bug', 'Dead Bug', 'Jimicsiga caloosha (dead bug)', 'core', ['bodyweight'], 'beginner', ['core'], [], ['bird-dog'],
    t('Lie on your back, arms up, hips and knees at right angles.', 'Dhabarka u jiifso, gacmaha kor u taag, jilbaha laab.'),
    [t('Extend the opposite arm and leg slowly.', 'Gacan iyo lug iska soo horjeeda tartiib u fidi.'), t('Return and swap sides.', 'Soo celi oo dhinaca beddel.')],
    [t('Lower back lifting off the floor.', 'Dhabarka hoose oo dhulka ka kaca.')]),
  ex('bird-dog', 'Bird Dog', 'Jimicsiga isu-dheelitirka (bird dog)', 'core', ['bodyweight'], 'beginner', ['core'], ['glutes'], ['dead-bug'],
    t('Start on hands and knees.', 'Gacmaha iyo jilbaha ku istaag.'),
    [t('Reach the opposite arm and leg out.', 'Gacan iyo lug iska soo horjeeda fidi.'), t('Hold briefly, return and swap.', 'Yara hay, soo celi oo beddel.')],
    [t('Hips rotating open.', 'Sinta oo wareegta.')]),
];

const squat = ['goblet-squat', 'leg-press', 'barbell-squat', 'bodyweight-squat'];
const hinge = ['dumbbell-rdl', 'barbell-rdl', 'glute-bridge'];
const lunge = ['split-squat', 'reverse-lunge'];
const push = ['dumbbell-bench-press', 'chest-press-machine', 'push-up', 'incline-push-up'];
const overhead = ['dumbbell-shoulder-press', 'machine-shoulder-press'];
const pull = ['lat-pulldown', 'seated-cable-row', 'one-arm-row'];
const core = ['dead-bug', 'bird-dog'];
const s = (movement: Movement, candidates: string[], priority: 1 | 2 = 1) => ({ movement, candidates, priority });

const fullA = { name: t('Full body A', 'Jirka oo dhan A'), slots: [s('squat', squat), s('push', push), s('pull', pull), s('hinge', hinge), s('core', core, 2), s('lunge', lunge, 2)] };
const fullB = { name: t('Full body B', 'Jirka oo dhan B'), slots: [s('hinge', hinge), s('overhead', overhead), s('pull', [...pull].reverse()), s('lunge', lunge), s('push', push, 2), s('core', [...core].reverse(), 2)] };
const upper = (x: string) => ({ name: t(`Upper body ${x}`, `Qaybta sare ${x}`), slots: [s('push', push), s('pull', x === 'A' ? pull : [...pull].reverse()), s('overhead', overhead), s('core', core, 2)] });
const lower = (x: string) => ({ name: t(`Lower body ${x}`, `Qaybta hoose ${x}`), slots: [s('squat', squat), s('hinge', hinge), s('lunge', x === 'A' ? lunge : [...lunge].reverse()), s('core', core, 2)] });

export const templates: Template[] = [
  { templateId: 'full-body-ab', version: 1, daysPerWeek: [2, 3], days: [fullA, fullB] },
  { templateId: 'upper-lower', version: 1, daysPerWeek: [4], days: [upper('A'), lower('A'), upper('B'), lower('B')] },
];
