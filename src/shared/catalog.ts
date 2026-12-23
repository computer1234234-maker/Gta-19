export type VehicleKind =
  | 'sedan'
  | 'coupe'
  | 'taxi'
  | 'van'
  | 'police'
  | 'truck'
  | 'suv'
  | 'muscle'
  | 'limo'
  | 'ambulance'
  | 'bus';

export interface VehicleArchetype {
  id: string;
  kind: VehicleKind;
  name: string;
  subtitle: string;
  description: string;
  color: number;
  accentColor: number;
  maxSpeed: number;
  accel: number;
  turnRate: number;
  maxHp: number;
  width: number;
  length: number;
  height: number;
  spawnHint: { x: number; z: number };
  voiceLine: string;
}

export interface MissionDef {
  id: string;
  index: number;
  title: string;
  speaker: 'БОСС' | 'ДИСПЕТЧЕР' | 'ТАКСИСТ' | 'МЕХАНИК';
  shortObjective: string;
  description: string;
  reward: number;
  timeLimitSec: number;
  requiredVehicle?: VehicleKind;
  startPos: { x: number; z: number };
  pickupPos?: { x: number; z: number };
  dropoffPos: { x: number; z: number };
  checkpoints?: Array<{ x: number; z: number }>;
  wantedOnStart?: number;
  hasGuard?: boolean;
  introVoice: string;
  midpointVoice?: string;
  completeVoice: string;
}

export interface DistrictPoi {
  id: string;
  name: string;
  category: 'район' | 'сервис' | 'ориентир';
  description: string;
  x: number;
  z: number;
  voiceLine: string;
}

export interface RadioQuote {
  id: string;
  speaker: 'РАДИО' | 'ДИСПЕТЧЕР' | 'БОСС' | 'ОФИЦЕР';
  title: string;
  text: string;
  description: string;
  x: number;
  z: number;
}

export interface CatalogItem {
  id: string;
  type: 'vehicle' | 'mission' | 'location' | 'radio';
  title: string;
  subtitle: string;
  description: string;
  searchText: string;
  x: number;
  z: number;
  voiceLine?: string;
  speaker?: string;
  missionIndex?: number;
}

export const VEHICLE_ARCHETYPES: Record<VehicleKind, VehicleArchetype> = {
  coupe: {
    id: 'veh-coupe',
    kind: 'coupe',
    name: 'Вулкан GT',
    subtitle: 'Спортивное купе · Очень быстрый',
    description: 'Низкое двухдверное спортивное купе эпохи 2001 года. Молниеносный разгон, жёсткая подвеска, отлично подходит для дрифта и ухода от полиции. Часто стоит у промзоны и центрального бульвара.',
    color: 0xd98a2b,
    accentColor: 0x22262e,
    maxSpeed: 31,
    accel: 22,
    turnRate: 2.75,
    maxHp: 110,
    width: 2.05,
    length: 4.5,
    height: 1.28,
    spawnHint: { x: 4.2, z: 16 },
    voiceLine: 'Вот это зверь! Вулкан GT наш, жми на газ!',
  },
  sedan: {
    id: 'veh-sedan',
    kind: 'sedan',
    name: 'Курума Классик',
    subtitle: 'Городской седан · Сбалансированный',
    description: 'Надёжный четырёхдверный седан. Предсказуемое управление на мокром асфальте, тихий мотор и вместительный багажник. Встречается на всех улицах города.',
    color: 0x4e6675,
    accentColor: 0x272d36,
    maxSpeed: 24,
    accel: 15,
    turnRate: 2.35,
    maxHp: 135,
    width: 2.0,
    length: 4.6,
    height: 1.48,
    spawnHint: { x: 0, z: -26 },
    voiceLine: 'Обычный седан. Не привлечёт лишнего внимания.',
  },
  taxi: {
    id: 'veh-taxi',
    kind: 'taxi',
    name: 'Жёлтое Такси',
    subtitle: 'Служба города · Манёвренный',
    description: 'Классическое жёлтое такси с шашечкой на крыше. Быстрый старт со светофора и лёгкий поворот на перекрёстках. Необходимо для ночной миссии у парка.',
    color: 0xe3b432,
    accentColor: 0x1a1c20,
    maxSpeed: 25,
    accel: 17,
    turnRate: 2.5,
    maxHp: 125,
    width: 2.02,
    length: 4.65,
    height: 1.56,
    spawnHint: { x: 26, z: 0 },
    voiceLine: 'Шашечки на крыше — значит, нас везде пропустят.',
  },
  van: {
    id: 'veh-van',
    kind: 'van',
    name: 'Фургон Инкассатор',
    subtitle: 'Бронированный · Тяжёлый',
    description: 'Тяжёлый стальной фургон. Медленный разгон, зато выдерживает серьёзные удары и легко пробивает полицейские заграждения.',
    color: 0x4f5659,
    accentColor: 0x2d3236,
    maxSpeed: 20,
    accel: 11,
    turnRate: 1.85,
    maxHp: 220,
    width: 2.25,
    length: 5.2,
    height: 2.25,
    spawnHint: { x: -30, z: 32 },
    voiceLine: 'Тяжёлая броня. Пробьём любой заслон.',
  },
  police: {
    id: 'veh-police',
    kind: 'police',
    name: 'Патруль КПД',
    subtitle: 'Полицейский крузер · Сирена',
    description: 'Черно-белый полицейский автомобиль с мигалками и мощным перехваточным двигателем. Угон патрульной машины мгновенно повышает уровень розыска.',
    color: 0x1c2128,
    accentColor: 0xeae6da,
    maxSpeed: 28,
    accel: 19,
    turnRate: 2.55,
    maxHp: 155,
    width: 2.08,
    length: 4.75,
    height: 1.54,
    spawnHint: { x: -60, z: 0 },
    voiceLine: 'Мы угнали полицейскую машину! Сейчас будет жарко.',
  },
  truck: {
    id: 'veh-truck',
    kind: 'truck',
    name: 'Докер Грузовик',
    subtitle: 'Портовый тягач · Таран',
    description: 'Грузовик с открытым кузовом из промзоны. Огромная масса позволяет сносить любые преграды на дороге.',
    color: 0x8f412d,
    accentColor: 0x2b2d30,
    maxSpeed: 18,
    accel: 9.5,
    turnRate: 1.65,
    maxHp: 260,
    width: 2.38,
    length: 5.8,
    height: 2.55,
    spawnHint: { x: -60, z: 42 },
    voiceLine: 'Вот это махина! Дорогу расчищать одно удовольствие.',
  },
  suv: {
    id: 'veh-suv',
    kind: 'suv',
    name: 'Атлас 4x4',
    subtitle: 'Внедорожник · Прочный',
    description: 'Высокий городской внедорожник с багажником на крыше и запасным колесом сзади. Уверенно держит удар и хорошо едет по любому покрытию.',
    color: 0x2f5a47,
    accentColor: 0x1e2226,
    maxSpeed: 23.5,
    accel: 14.5,
    turnRate: 2.15,
    maxHp: 195,
    width: 2.18,
    length: 4.9,
    height: 1.98,
    spawnHint: { x: 14, z: -8 },
    voiceLine: '',
  },
  muscle: {
    id: 'veh-muscle',
    kind: 'muscle',
    name: 'Бизон V8',
    subtitle: 'Маслкар · Резвый разгон',
    description: 'Классический американский маслкар с воздухозаборником на капоте и двойной полосой. Брутальный звук мотора и яркий занос в поворотах.',
    color: 0x9f2326,
    accentColor: 0xf0ede6,
    maxSpeed: 30,
    accel: 21.5,
    turnRate: 2.65,
    maxHp: 135,
    width: 2.1,
    length: 4.85,
    height: 1.32,
    spawnHint: { x: -12, z: 22 },
    voiceLine: '',
  },
  limo: {
    id: 'veh-limo',
    kind: 'limo',
    name: 'Император Лимузин',
    subtitle: 'Представительский · Длинный',
    description: 'Чёрный удлинённый лимузин с тонированными окнами и хромированной отделкой. Идеален для неспешной поездки по ночным проспектам.',
    color: 0x17191f,
    accentColor: 0xc9cdd4,
    maxSpeed: 21.5,
    accel: 11.5,
    turnRate: 1.55,
    maxHp: 215,
    width: 2.1,
    length: 7.4,
    height: 1.5,
    spawnHint: { x: -6, z: -42 },
    voiceLine: '',
  },
  ambulance: {
    id: 'veh-ambulance',
    kind: 'ambulance',
    name: 'Скорая Помощь',
    subtitle: 'Спецтранспорт · Мигалка',
    description: 'Бело-красный медицинский фургон со спецсигналами на крыше и просторным кузовом.',
    color: 0xf0efe9,
    accentColor: 0xc92a2a,
    maxSpeed: 24.5,
    accel: 15,
    turnRate: 1.95,
    maxHp: 205,
    width: 2.28,
    length: 5.5,
    height: 2.48,
    spawnHint: { x: 46, z: -4 },
    voiceLine: '',
  },
  bus: {
    id: 'veh-bus',
    kind: 'bus',
    name: 'Городской Автобус',
    subtitle: 'Автобус · Сверхтяжёлый',
    description: 'Длинный городской автобус с панорамными окнами. Невероятная инерция и высокая прочность кузова.',
    color: 0x2f5f8f,
    accentColor: 0xe6b43a,
    maxSpeed: 17.5,
    accel: 8.2,
    turnRate: 1.35,
    maxHp: 310,
    width: 2.48,
    length: 8.6,
    height: 2.95,
    spawnHint: { x: -46, z: 6 },
    voiceLine: '',
  },
};

export const MISSIONS: MissionDef[] = [
  {
    id: 'mission-1',
    index: 0,
    title: 'Угон у бульвара',
    speaker: 'БОСС',
    shortObjective: 'Сядь в спортивное купе и доставь в гараж в Промзоне',
    description: 'Первое задание в Секторе III. Нужно угнать быстрое жёлто-оранжевое купе Вулкан GT и отогнать его в закрытый гараж в южной промзоне до окончания таймера.',
    reward: 1500,
    timeLimitSec: 120,
    startPos: { x: -2.4, z: 2 },
    dropoffPos: { x: -30, z: 44 },
    introVoice: 'Слушай внимательно. Мне нужно спортивное купе Вулкан. Забирай машину и гони в гараж в промзоне.',
    midpointVoice: 'Отлично, ты за рулём. Теперь в гараж на юго-западе, не поцарапай краску.',
    completeVoice: 'Чистая работа! Деньги у тебя, заглядывай за следующим делом.',
  },
  {
    id: 'mission-2',
    index: 1,
    title: 'Такси до полуночи',
    speaker: 'ТАКСИСТ',
    shortObjective: 'Забери курьера у Центрального парка и доставь к закусочной',
    description: 'Срочная перевозка под прикрытием. Подбери связного у фонтана Центрального парка и быстро доставь его к круглосуточной закусочной в Старом квартале.',
    reward: 2500,
    timeLimitSec: 110,
    startPos: { x: 24, z: 4 },
    pickupPos: { x: 30, z: -28 },
    dropoffPos: { x: 34, z: 44 },
    introVoice: 'Наш курьер ждёт у центрального парка. Подбери его и вези к закусочной в старом квартале.',
    midpointVoice: 'Курьер в салоне! Жми к закусочной, пока улицы пустые.',
    completeVoice: 'Точно по расписанию. Держи свою долю.',
  },
  {
    id: 'mission-3',
    index: 2,
    title: 'Ночные чекпоинты',
    speaker: 'ДИСПЕТЧЕР',
    shortObjective: 'Пройди все 4 контрольные точки по городу за время',
    description: 'Проверка водительских навыков на улицах Сектора III. Пронесись через четыре контрольные точки в центре, у доков, в парке и у маяка.',
    reward: 4000,
    timeLimitSec: 115,
    startPos: { x: -2, z: -12 },
    checkpoints: [
      { x: 0, z: -60 },
      { x: 60, z: -60 },
      { x: 60, z: 42 },
      { x: 0, z: 60 },
    ],
    dropoffPos: { x: 0, z: 60 },
    wantedOnStart: 1,
    introVoice: 'Трасса открыта. Пройди все четыре маячка на скорости, копы уже прислушиваются к мотору.',
    midpointVoice: 'Два пройдены, не сбавляй ход!',
    completeVoice: 'Блестящий заезд! Весь квартал слышал твой выхлоп.',
  },
  {
    id: 'mission-4',
    index: 3,
    title: 'Посылка из доков',
    speaker: 'БОСС',
    shortObjective: 'Забери кейс в промзоне и уйди от полиции к северной площади',
    description: 'На портовой стоянке оставлен дипломат с документами. Его охраняет вооружённый тип — прорвись к точке, забери груз и скройся от преследования на севере.',
    reward: 6000,
    timeLimitSec: 130,
    startPos: { x: -56, z: 18 },
    pickupPos: { x: -74, z: 42 },
    dropoffPos: { x: -30, z: -74 },
    wantedOnStart: 2,
    hasGuard: true,
    introVoice: 'В доках оставили важный кейс. Забери его, но осторожно — там охрана и патруль рядом.',
    midpointVoice: 'Кейс у тебя! Полиция на хвосте, уходи на северную площадь!',
    completeVoice: 'Невероятно, ты выбрался сухим из воды. Гонорар на счету.',
  },
  {
    id: 'mission-5',
    index: 4,
    title: 'Финальный перехват',
    speaker: 'МЕХАНИК',
    shortObjective: 'Уйди от трёх звёзд розыска и доберись до маяка в порту',
    description: 'Кульминация ночи в Секторе III. На хвост садится усиленный патруль города. Доберись до дальнего причала у маяка на юго-востоке, чтобы завершить операцию.',
    reward: 10000,
    timeLimitSec: 140,
    startPos: { x: -24, z: -60 },
    dropoffPos: { x: 140, z: 140 },
    wantedOnStart: 3,
    introVoice: 'Все посты перекрыты! Это финал — гони к маяку на южном причале, катер уже ждёт.',
    completeVoice: 'Поздравляю! Ты покорил Сектор три. Город у твоих ног.',
  },
];

export const DISTRICT_POIS: DistrictPoi[] = [
  {
    id: 'poi-downtown',
    name: 'Деловой центр',
    category: 'район',
    description: 'Высотные небоскрёбы, стеклянные фасады, офисная площадь и главный северный проспект. Здесь часто ездят быстрые седаны и купе.',
    x: -30,
    z: -30,
    voiceLine: 'Вы въехали в Деловой центр.',
  },
  {
    id: 'poi-park',
    name: 'Центральный парк',
    category: 'район',
    description: 'Тихая зелёная зона с фонтаном, скамейками и аллеями фонарей. Хорошее место, чтобы срезать путь или оторваться от погони.',
    x: 30,
    z: -30,
    voiceLine: 'Центральный парк. Сбавь скорость у фонтана.',
  },
  {
    id: 'poi-docks',
    name: 'Промзона и доки',
    category: 'район',
    description: 'Кирпичные склады, грузовые контейнеры, гараж доставки и тяжёлые грузовики у воды.',
    x: -30,
    z: 30,
    voiceLine: 'Промзона и портовые склады.',
  },
  {
    id: 'poi-quarter',
    name: 'Старый квартал',
    category: 'район',
    description: 'Уютные кирпичные дома, неоновая круглосуточная закусочная и парковка с такси.',
    x: 30,
    z: 30,
    voiceLine: 'Старый квартал. Здесь всегда горят вывески.',
  },
  {
    id: 'poi-garage',
    name: 'Автомастерская «Перекраска»',
    category: 'сервис',
    description: 'Ремонт кузова, восстановление прочности автомобиля и сброс уровня розыска полиции. Въезжай внутрь, чтобы скрыться от патрулей.',
    x: -30,
    z: 44,
    voiceLine: 'Мастерская перекраски. Чиним машину и снимаем хвост.',
  },
  {
    id: 'poi-repair-east',
    name: 'Сервис у Восточного моста',
    category: 'сервис',
    description: 'Дополнительная станция ремонта и перекраски на восточном побережье.',
    x: 72,
    z: -16,
    voiceLine: 'Восточный гараж на связи.',
  },
  {
    id: 'poi-lighthouse',
    name: 'Портовый маяк',
    category: 'ориентир',
    description: 'Высокий сигнальный маяк на дальнем юго-восточном пирсе.',
    x: 268,
    z: 268,
    voiceLine: 'Южный маяк. Вид на всю бухту.',
  },
  {
    id: 'poi-repair-west',
    name: 'Портовый Сервис',
    category: 'сервис',
    description: 'Большая станция ремонта и перекраски в Западном грузовом порту.',
    x: -210,
    z: 150,
    voiceLine: 'Портовый сервис.',
  },
  {
    id: 'poi-repair-far-east',
    name: 'Восточный Гараж',
    category: 'сервис',
    description: 'Сервис ремонта и снятия розыска в районе Южного берега.',
    x: 210,
    z: 150,
    voiceLine: 'Восточный гараж.',
  },
];

export const RADIO_QUOTES: RadioQuote[] = [
  {
    id: 'radio-1',
    speaker: 'РАДИО',
    title: 'Ночная волна FM',
    text: 'В эфире Ночная Волна Сектора три. На дорогах сыро после дождя, берегите тормоза и не злите патруль.',
    description: 'Атмосферный выпуск городского радио про ночную погоду и обстановку на улицах.',
    x: 0,
    z: 0,
  },
  {
    id: 'radio-2',
    speaker: 'ДИСПЕТЧЕР',
    title: 'Сводка по угону',
    text: 'Всем постам, замечен подозреваемый на угнанном автомобиле возле центрального бульвара. Начать перехват.',
    description: 'Полицейская радиопередача об угоне машины и объявлении розыска.',
    x: -60,
    z: 0,
  },
  {
    id: 'radio-3',
    speaker: 'БОСС',
    title: 'Совет по выживанию',
    text: 'Если прижмёт полиция, заезжай в гараж перекраски в промзоне. Сменишь цвет — и они тебя не узнают.',
    description: 'Подсказка о том, как сбросить звёзды розыска и починить повреждённый автомобиль.',
    x: -30,
    z: 44,
  },
];

export function buildCatalog(): CatalogItem[] {
  const items: CatalogItem[] = [];

  for (const v of Object.values(VEHICLE_ARCHETYPES)) {
    items.push({
      id: v.id,
      type: 'vehicle',
      title: v.name,
      subtitle: v.subtitle,
      description: v.description.replace(' Необходимо для ночной миссии у парка.', ''),
      searchText: `Автомобиль машина транспорт угон: ${v.name}. ${v.subtitle}. ${v.description}`,
      x: v.spawnHint.x,
      z: v.spawnHint.z,
    });
  }

  for (const p of DISTRICT_POIS) {
    items.push({
      id: p.id,
      type: 'location',
      title: p.name,
      subtitle: p.category === 'сервис' ? 'Сервис и ремонт' : p.category === 'ориентир' ? 'Ориентир' : 'Район города',
      description: p.description.replace(' Точка эвакуации финальной миссии.', ''),
      searchText: `Локация место район карта: ${p.name}. ${p.category}. ${p.description}`,
      x: p.x,
      z: p.z,
    });
  }

  return items;
}
