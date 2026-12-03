const { getDb } = require('./database');
const { hashPassword } = require('../services/authService');

function seedIfEmpty() {
  const db = getDb();
  const countRow = db.prepare('SELECT COUNT(*) AS cnt FROM locations').get();
  if (countRow.cnt > 0) {
    return;
  }

  const now = new Date().toISOString();

  // Seed real angler accounts (with scrypt-hashed passwords)
  const insertUser = db.prepare(`
    INSERT INTO users (display_name, email, password_hash, created_at)
    VALUES (?, ?, ?, ?)
  `);
  const demoPassHash = hashPassword('volyn2026');
  const u1 = Number(insertUser.run('Олександр Волинський', 'oleksandr@volynfish.ua', demoPassHash, now).lastInsertRowid);
  const u2 = Number(insertUser.run('Сергій Луцький', 'serhiy@volynfish.ua', demoPassHash, now).lastInsertRowid);
  const u3 = Number(insertUser.run('Ігор Ковельський', 'ihor@volynfish.ua', demoPassHash, now).lastInsertRowid);

  // Mutual friendships for testing "Лише для друзів" visibility
  const insertFriend = db.prepare(
    `INSERT INTO friendships (user_id, friend_id, created_at) VALUES (?, ?, ?)`
  );
  insertFriend.run(u1, u2, now);
  insertFriend.run(u2, u1, now);
  insertFriend.run(u1, u3, now);
  insertFriend.run(u3, u1, now);

  const locations = [
    // 5 core locations from locations.md
    {
      slug: 'starytsi-styru-pidhaitsi',
      name: 'Стариці річки Стир біля села Підгайці',
      region: 'Волинська область',
      district: 'Луцький район (Підгайцівська громада)',
      water_type: 'стариця',
      lat: 50.7118,
      lng: 25.3835,
      summary:
        'Заплавні луки та стариці поруч із руслом Стиру за кілька кілометрів на південний схід від Луцька. Спокійна вода без сильної течії, зручна для поплавкової та фідерної ловлі з берега, а також спінінга вздовж заток.',
      access_info:
        'Під’їхати можна з боку Підгайців через сільські, польові та лучні дороги. У суху погоду підхід до берега переважно зручний, після дощів заплавні луки можуть бути вологими та в’язкими. Зручно ловити як з берега на поплавок або фідер, так і зі спінінгом уздовж заток.',
      restrictions:
        'Діють загальні правила любительського рибальства для Волинської області: добова норма вилову - до 3 кг (плюс одна трофейна особина понад дозволений розмір), до 7 гачків на одного рибалку. Щорічна весняно-літня нерестова заборона: на річках зазвичай з 1 квітня до 20 травня, на придаткових системах - до 30 червня. Заборона лову на зимувальних ямах з 1 листопада до весни. Враховуйте місцеві безпекові вимоги в період воєнного стану.',
      depth_min_m: 1.0,
      depth_max_m: 3.4,
      water_temp_c: 13.5,
      depth_temp_source: 'вимір',
      depth_temp_updated_at: '2026-10-18',
      current_strength: 'слабка',
      beginner_friendly: 1,
      access_fee: 'Вільний доступ',
      boat_recommended: 0,
      tackle_notes:
        'Оптимальні легкі поплавкові оснастки (2–4 г) або пікер/фідер із годівницями 25–40 г. Повідець 0.12–0.14 мм, при лові щуки вздовж очерету - силікон 3–3.5" на легкій джиг-головці.',
      is_featured_volyn: 1,
    },
    {
      slug: 'richka-styr-pidhaitsi',
      name: 'Ділянка річки Стир біля села Підгайці',
      region: 'Волинська область',
      district: 'Луцький район (Підгайцівська громада)',
      water_type: 'річка',
      lat: 50.7075,
      lng: 25.3740,
      summary:
        'Руслова ділянка річки Стир безпосередньо поруч зі старицями, приблизно за 7 км від центру Луцька у Підгайцівській громаді. Підходить для фідерної, донної та спінінгової ловлі на течії.',
      access_info:
        'Підхід через лугову зону біля села Підгайці; уздовж берега є протоптані стежки та відкриті вікна для закидання спінінга чи донних снастей. Частина берега поросла травою й чагарником, варто обирати підготовлені підходи й зважати на стан ґрунту після дощів.',
      restrictions:
        'Загальнообласні норми для річок Волині: добовий ліміт вилову до 3 кг (плюс трофей), не більше 7 гачків, заборона лову на зимувальних ямах з 1 листопада, нерестова заборона на річках зазвичай з 1 квітня по 20 травня. Окремі ділянки Стиру можуть входити до переліку нерестовищ - перед виїздом звіряйте наказ рибоохорони.',
      depth_min_m: 1.8,
      depth_max_m: 5.2,
      water_temp_c: 12.0,
      depth_temp_source: 'вимір',
      depth_temp_updated_at: '2026-10-19',
      current_strength: 'помірна',
      beginner_friendly: 0,
      access_fee: 'Вільний доступ',
      boat_recommended: 0,
      tackle_notes:
        'На русловій течії Стиру використовуйте фідерні годівниці 60–90 г із зачепами та плетений шнур 0.12–0.14 мм. Для джигової ловлі по ямах - ваги 12–20 г.',
      is_featured_volyn: 1,
    },
    {
      slug: 'teremno-lutsk',
      name: 'Ставок / озеро Теремно',
      region: 'Волинська область',
      district: 'Східна околиця Луцька (район Теремно)',
      water_type: 'ставок',
      lat: 50.7445,
      lng: 25.3885,
      summary:
        'Міська водойма у східній частині Луцька, орієнтовно за 4–5 км від центру міста. Зручна локація для швидкого виїзду міським транспортом і спокійної берегової ловлі.',
      access_info:
        'Дістатися легко міським транспортом або автомобілем міськими вулицями з підходом до берегової лінії. Берег місцями облаштований і має протоптані підходи біля дамби та житлової зони.',
      restrictions:
        'У довідниках зазначається вільний доступ, але є розбіжності щодо часових рамок (цілодобово чи лише світлий час доби), тому краще планувати риболовлю вдень. Застосовуються стандартні обмеження: до 3 кг на добу, дозволені знаряддя лову та сезонні нерестові заборони.',
      depth_min_m: 0.9,
      depth_max_m: 2.8,
      water_temp_c: 14.0,
      depth_temp_source: 'оцінка',
      depth_temp_updated_at: '2026-10-15',
      current_strength: 'відсутня',
      beginner_friendly: 1,
      access_fee: 'Вільний доступ (денний час)',
      boat_recommended: 0,
      tackle_notes:
        'Стояча вода дозволяє комфортно ловити маховою вудкою 4–5 м або легким фідером (годівниці 15–25 г) на мотиля, опариша та перловку.',
      is_featured_volyn: 1,
    },
    {
      slug: 'ozero-sviate-shchytynska-volia',
      name: 'Озеро Святе біля села Щитинська Воля',
      region: 'Волинська область',
      district: 'Ковельський район (північна поліська зона)',
      water_type: 'озеро',
      lat: 51.7736,
      lng: 24.5397,
      summary:
        'Тихе поліське озеро поблизу села Щитинська Воля на півночі Волинської області. Природна водойма з чистою водою, лісовими берегами та очеретяними заростями.',
      access_info:
        'Береги водойми подекуди густо зарослі прибережною рослинністю, через що ловля з берега буває ускладненою і частіше практикується з човна. Під’їзд здійснюється сільськими, лісовими та польовими дорогами, стан яких залежить від погоди.',
      restrictions:
        'Загальні правила любительського лову, нерестова заборона на озерах (зазвичай з 1 квітня до 10 червня), обмеження щодо використання плавзасобів у заборонені періоди та на заповідних/охоронних ділянках, заборона лову на зимувальних ямах.',
      depth_min_m: 1.5,
      depth_max_m: 6.5,
      water_temp_c: 11.5,
      depth_temp_source: 'оцінка',
      depth_temp_updated_at: '2026-10-12',
      current_strength: 'відсутня',
      beginner_friendly: 0,
      access_fee: 'Вільний доступ',
      boat_recommended: 1,
      tackle_notes:
        'З човна ефективно обловлювати кромку очерету та перепади глибин на щуку й окуня (коливні блешні, воблери, силікон) або ловити на поплавок у вікнах.',
      is_featured_volyn: 1,
    },
    {
      slug: 'ozero-domashnie-liubokhyny',
      name: 'Озеро Домашнє біля села Любохини',
      region: 'Волинська область',
      district: 'Ковельський район (село Любохини)',
      water_type: 'озеро',
      lat: 51.4912,
      lng: 24.3036,
      summary:
        'Природне озеро безпосередньо біля села Любохини зі зручним підходом із боку населеного пункту. Добре відоме серед місцевих рибалок линем, карасем та щукою.',
      access_info:
        'Підхід можливий із боку села Любохини - водойма прилягає до населеного пункту, біля берега є прибережні орієнтири. Краще планувати виїзд у світлий час доби й оцінювати зручні підходи на місці.',
      restrictions:
        'У відкритих джерелах трапляються суперечливі дані щодо статусу водойми (вільний доступ чи можлива оренда/оплата) та обмежень щодо човнів у нерестовий період. Перед поїздкою перевірте актуальний статус на місці та дотримуйтесь норми 3 кг.',
      depth_min_m: 1.2,
      depth_max_m: 4.8,
      water_temp_c: 12.2,
      depth_temp_source: 'оцінка',
      depth_temp_updated_at: '2026-10-14',
      current_strength: 'відсутня',
      beginner_friendly: 1,
      access_fee: 'Уточнювати на місці (вільний доступ / можлива оренда)',
      boat_recommended: 0,
      tackle_notes:
        'Класична поплавкова снасть із чутливим поплавцем біля прибережної трави на лина й карася; у вечірній час працює легка донка або спінінг уздовж латаття.',
      is_featured_volyn: 1,
    },

    // Additional major fishing locations across Volyn Oblast
    {
      slug: 'ozero-svityaz-shatsk',
      name: 'Озеро Світязь (Шацький НПП)',
      region: 'Волинська область',
      district: 'Ковельський район (Шацька громада)',
      water_type: 'озеро',
      lat: 51.4999,
      lng: 23.8409,
      summary:
        'Найбільше та найглибше озеро України карстового походження (максимальна глибина до 58.4 м) із надзвичайно прозорою водою. Риболовля результативна на глибинних свалах, у затоках та біля острова.',
      access_info:
        'Зручний під’їзд асфальтованими дорогами через смт Шацьк, села Світязь, Гряда або Пульмо. Через мілководну прибережну смугу для повноцінної ловлі ляща, окуня та щуки часто використовують човен або заходять у забродному комбінезоні.',
      restrictions:
        'Водойма входить до складу Шацького національного природного парку: діють режимні обмеження парку, заборона промислового й браконьєрського лову, обмеження на моторні човни у заповідних зонах, нерестові заборони та добовий ліміт 3 кг.',
      depth_min_m: 1.5,
      depth_max_m: 58.4,
      water_temp_c: 12.5,
      depth_temp_source: 'вимір',
      depth_temp_updated_at: '2026-10-17',
      current_strength: 'відсутня',
      beginner_friendly: 0,
      access_fee: 'Вільний доступ (правила Шацького НПП)',
      boat_recommended: 1,
      tackle_notes:
        'Через високу прозорість води бажані тонкі флюорокарбонові повідці (0.14–0.20 мм), ехолот для пошуку бровки (6–14 м) та тихий підхід до точки.',
      is_featured_volyn: 1,
    },
    {
      slug: 'ozero-pulemetske',
      name: 'Озеро Пулемецьке (Шацька група)',
      region: 'Волинська область',
      district: 'Ковельський район (район с. Пулемець)',
      water_type: 'озеро',
      lat: 51.5425,
      lng: 23.7119,
      summary:
        'Друге за площею озеро Шацької групи (понад 1600 га), значно менш людне порівняно зі Світязем. Водиться понад 20 видів риби, зокрема судак, щука, великий лящ, лин та канадський сомик.',
      access_info:
        'Під’їзд через село Пулемець або Кошари. Значна частина берегів очеретяна, тому рибалки часто користуються дерев’яними містками або виходять на човнах у прикормлені сектори.',
      restrictions:
        'Територія Шацького НПП та прикордонної смуги - при собі обов’язково мати документи, дотримуватися прикордонного режиму, нерестових строків та правил парку.',
      depth_min_m: 1.4,
      depth_max_m: 19.2,
      water_temp_c: 12.0,
      depth_temp_source: 'оцінка',
      depth_temp_updated_at: '2026-10-16',
      current_strength: 'відсутня',
      beginner_friendly: 0,
      access_fee: 'Вільний доступ (правила НПП та прикордонної зони)',
      boat_recommended: 1,
      tackle_notes:
        'Для судака й щуки на чистих плесах працюють джигові приманки 8–14 г і воблери-кренки; з містків результативний фідер із кукурудзою та опаришем.',
      is_featured_volyn: 1,
    },
    {
      slug: 'ozero-pisochne-melnyky',
      name: 'Озеро Пісочне біля села Мельники',
      region: 'Волинська область',
      district: 'Ковельський район (район с. Мельники)',
      water_type: 'озеро',
      lat: 51.5222,
      lng: 23.8611,
      summary:
        'Мальовниче озеро з піщаним дном та хвойним лісом навколо, одне з найчистіших серед Шацьких озер. Популярне для берегової поплавкової ловлі, спінінга на окуня та спокійного відпочинку.',
      access_info:
        'Зручний асфальтований під’їзд через село Мельники (приблизно 8 км від смт Шацьк). Широкі піщані пляжі й просіки в лісі дають комфортний підхід до води без густого очерету.',
      restrictions:
        'Правила Шацького національного природного парку: дотримання санітарного режиму, добова норма вилову до 3 кг, сезонні нерестові обмеження.',
      depth_min_m: 1.0,
      depth_max_m: 16.0,
      water_temp_c: 13.0,
      depth_temp_source: 'оцінка',
      depth_temp_updated_at: '2026-10-15',
      current_strength: 'відсутня',
      beginner_friendly: 1,
      access_fee: 'Вільний доступ (правила Шацького НПП)',
      boat_recommended: 0,
      tackle_notes:
        'Для окуня на піщаних бровках чудово працює мікроджиг (2–5 г) та невеликі вертушки; мирна риба бере на поплавок із черв’яком і опаришем.',
      is_featured_volyn: 1,
    },
    {
      slug: 'ozero-lyutsymer-shatsk',
      name: 'Озеро Люцимер (смт Шацьк)',
      region: 'Волинська область',
      district: 'Ковельський район (смт Шацьк)',
      water_type: 'озеро',
      lat: 51.4744,
      lng: 23.9164,
      summary:
        'Озеро безпосередньо біля південної околиці Шацька. Мілководніше за Світязь (середня глибина близько 4 м), тому навесні швидше прогрівається і раніше відкриває активний кльов карася, ляща та лина.',
      access_info:
        'Дуже зручний підхід із боку смт Шацьк та прибережних вулиць; є облаштовані пірси та відкриті берегові ділянки.',
      restrictions:
        'Діють правила Шацького НПП, нерестові заборони (квітень–червень) та добовий ліміт вилову.',
      depth_min_m: 1.2,
      depth_max_m: 11.2,
      water_temp_c: 13.8,
      depth_temp_source: 'оцінка',
      depth_temp_updated_at: '2026-10-16',
      current_strength: 'відсутня',
      beginner_friendly: 1,
      access_fee: 'Вільний доступ (правила Шацького НПП)',
      boat_recommended: 0,
      tackle_notes:
        'На прогрітих мілководних ділянках навесні й улітку добре працюють болонська вудка та фідер на середній дистанції.',
      is_featured_volyn: 1,
    },
    {
      slug: 'ozero-turske',
      name: 'Озеро Турське (село Тур)',
      region: 'Волинська область',
      district: 'Ковельський район (Заболоттівська громада)',
      water_type: 'озеро',
      lat: 51.6592,
      lng: 24.3028,
      summary:
        'Велике малолюдне поліське озеро (площа понад 1300 га) неподалік села Тур та селища Заболоття, сполучене системою каналів. Відзначається багатою кормовою базою для трофейної щуки, окуня та лина.',
      access_info:
        'Під’їзд через с. Тур або смт Заболоття. Береги низькі й заболочені, значною мірою порослі очеретом, тому основна риболовля відбувається з човна або на виходах до меліоративних каналів.',
      restrictions:
        'Діють загальні правила любительського рибальства Волинської області, нерестова заборона на озерах та прикордонні вимоги у північних районах.',
      depth_min_m: 1.0,
      depth_max_m: 2.6,
      water_temp_c: 12.8,
      depth_temp_source: 'оцінка',
      depth_temp_updated_at: '2026-10-11',
      current_strength: 'відсутня',
      beginner_friendly: 0,
      access_fee: 'Вільний доступ',
      boat_recommended: 1,
      tackle_notes:
        'На мілководних плесах серед водоростей найкраще працюють поверхневі приманки, незачіпляйки та воблери з малим заглибленням (0.3–0.8 м).',
      is_featured_volyn: 1,
    },
    {
      slug: 'ozero-krychevychi',
      name: 'Озеро Кричевичі (спортивно-трофейне)',
      region: 'Волинська область',
      district: 'Ковельський район (Колодяжненська громада)',
      water_type: 'озеро',
      lat: 51.2822,
      lng: 24.9661,
      summary:
        'Одна з найвідоміших спортивних коропових водойм Волині та України (близько 80 км від Луцька). Облаштовані сектори, висока щільність великого коропа, білого амура, щуки та судака.',
      access_info:
        'Під’їзд із траси через с. Кричевичі. Навколо озера обладнані дерев’яні помости, під’їзди до секторів та охорона.',
      restrictions:
        'Платна спортивна водойма: обов’язкове попереднє бронювання сектора, наявність коропового мата та антисептика; діє принцип «піймав - відпусти» для трофейної риби.',
      depth_min_m: 1.5,
      depth_max_m: 5.5,
      water_temp_c: 13.2,
      depth_temp_source: 'вимір',
      depth_temp_updated_at: '2026-10-18',
      current_strength: 'відсутня',
      beginner_friendly: 1,
      access_fee: 'Платна (спортивний тариф, за попереднім бронюванням)',
      boat_recommended: 0,
      tackle_notes:
        'Коропові вудилища 3.5 lb, безпечні монтажі (інлайн або кліпса), тонучі та плаваючі бойли 14–20 мм, тигровий горіх.',
      is_featured_volyn: 1,
    },
    {
      slug: 'stavok-boholyuby',
      name: 'Ставок у селі Боголюби',
      region: 'Волинська область',
      district: 'Луцький район (10 км від Луцька)',
      water_type: 'ставок',
      lat: 50.7717,
      lng: 25.2178,
      summary:
        'Популярна зариблена водойма поблизу Луцька. Зручний варіант для одноденного виїзду за коропом, білим амуром, карасем та окунем.',
      access_info:
        'Швидкий доїзд автомобілем від Луцька в бік с. Боголюби (~15 хвилин). Берегова лінія прибрана, є підготовлені місця для встановлення снастей.',
      restrictions:
        'Платна риболовля за квитком орендаря: зазвичай обмежується кількість вудлищ (до 3 на рибалку) та діє ліміт вивезення риби за вагою; умови уточнюйте перед початком сесії.',
      depth_min_m: 1.2,
      depth_max_m: 3.6,
      water_temp_c: 13.6,
      depth_temp_source: 'оцінка',
      depth_temp_updated_at: '2026-10-14',
      current_strength: 'відсутня',
      beginner_friendly: 1,
      access_fee: 'Платна (уточнювати добовий тариф на водоймі)',
      boat_recommended: 0,
      tackle_notes:
        'Метод-фідер або класична фідерна снасть із кукурудзою, пелетсом та пуффами.',
      is_featured_volyn: 1,
    },
    {
      slug: 'richka-prypiat-liubeshiv',
      name: 'Річка Прип’ять (район селища Любешів)',
      region: 'Волинська область',
      district: 'Камінь-Каширський район (Любешівська громада)',
      water_type: 'річка',
      lat: 51.7719,
      lng: 25.5125,
      summary:
        'Головна водна артерія північної Волині з чистими поліськими плесами, рукавами й заплавами (у межах НПП «Прип’ять-Стохід»). Славиться щукою, сомом, жерехом, лящем та язем.',
      access_info:
        'Під’їзди можливі з боку селища Любешів, сіл Зарудчі та Сваловичі. Через заболочену заплаву навесні частина ділянок доступна лише з човна.',
      restrictions:
        'Частина акваторії належить до Національного природного парку «Прип’ять-Стохід»: діють природоохоронні зони, нерестові заборони, обмеження щодо зимових ям та прикордонний режим у північних громадах.',
      depth_min_m: 1.6,
      depth_max_m: 6.8,
      water_temp_c: 11.8,
      depth_temp_source: 'оцінка',
      depth_temp_updated_at: '2026-10-13',
      current_strength: 'помірна',
      beginner_friendly: 0,
      access_fee: 'Вільний доступ (правила НПП «Прип’ять-Стохід»)',
      boat_recommended: 1,
      tackle_notes:
        'На течії результативна проводка в проводку на поплавок, фідер із важкими годівницями (70–100 г), а також трофейний спінінг по звалах.',
      is_featured_volyn: 1,
    },
    {
      slug: 'richka-turiia-kovel',
      name: 'Річка Турія (ділянка біля міста Ковель)',
      region: 'Волинська область',
      district: 'Ковельський район',
      water_type: 'річка',
      lat: 51.2156,
      lng: 24.7147,
      summary:
        'Звивиста рівнинна річка в центральній частині Волинської області. У районі Ковеля та нижче за течією має багато заток, стариць і коряжників, що приваблює щуку, окуня, карася й плітку.',
      access_info:
        'Доступна прямо з меж Ковеля та прилеглих сіл (Бахів, Вербка, Облапи). Уздовж берега багато відкритих точок для берегової ловлі.',
      restrictions:
        'Загальні правила любительського рибальства Волинської області: норма 3 кг на добу, весняна нерестова заборона (1 квітня – 20 травня на річці), заборона лову на зимувальних ямах.',
      depth_min_m: 1.0,
      depth_max_m: 4.0,
      water_temp_c: 12.6,
      depth_temp_source: 'оцінка',
      depth_temp_updated_at: '2026-10-15',
      current_strength: 'слабка',
      beginner_friendly: 1,
      access_fee: 'Вільний доступ',
      boat_recommended: 0,
      tackle_notes:
        'Легкий спінінг (тест 3–15 г) для облову заток і прибережного зілля, або поплавкова вудка по зворотних течіях.',
      is_featured_volyn: 1,
    },
  ];

  const insertLoc = db.prepare(`
    INSERT INTO locations (
      slug, name, region, district, water_type, lat, lng, summary, access_info,
      restrictions, depth_min_m, depth_max_m, water_temp_c, depth_temp_source,
      depth_temp_updated_at, current_strength, beginner_friendly, access_fee,
      boat_recommended, tackle_notes, is_featured_volyn, created_at
    ) VALUES (
      @slug, @name, @region, @district, @water_type, @lat, @lng, @summary, @access_info,
      @restrictions, @depth_min_m, @depth_max_m, @water_temp_c, @depth_temp_source,
      @depth_temp_updated_at, @current_strength, @beginner_friendly, @access_fee,
      @boat_recommended, @tackle_notes, @is_featured_volyn, @created_at
    )
  `);

  const locIds = {};
  for (const loc of locations) {
    const res = insertLoc.run({ ...loc, created_at: now });
    locIds[loc.slug] = Number(res.lastInsertRowid);
  }

  // Water measurements
  const insertMeasurement = db.prepare(`
    INSERT INTO water_measurements (location_id, user_id, author_name, depth_m, water_temp_c, source_type, notes, measured_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);
  insertMeasurement.run(
    locIds['starytsi-styru-pidhaitsi'],
    u1,
    'Олександр Волинський',
    2.4,
    13.5,
    'вимір',
    'Замір маркером та термометром на виході з першої стариці.',
    '2026-10-18'
  );
  insertMeasurement.run(
    locIds['richka-styr-pidhaitsi'],
    u1,
    'Олександр Волинський',
    4.1,
    12.0,
    'вимір',
    'Руслова бровка, 18 м від правого берега.',
    '2026-10-19'
  );
  insertMeasurement.run(
    locIds['ozero-svityaz-shatsk'],
    u3,
    'Ігор Ковельський',
    8.6,
    12.5,
    'вимір',
    'Замір ехолотом на південному звалі.',
    '2026-10-17'
  );
  insertMeasurement.run(
    locIds['ozero-krychevychi'],
    u3,
    'Ігор Ковельський',
    3.8,
    13.2,
    'вимір',
    'Сектор 14, чисте тверде дно на дистанції 75 м.',
    '2026-10-18'
  );

  // Reviews
  const insertReview = db.prepare(`
    INSERT INTO reviews (location_id, user_id, author_name, quality_rating, quantity_rating, tags, comment, visited_at, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const seedReviews = [
    [
      locIds['starytsi-styru-pidhaitsi'],
      u1,
      'Олександр Волинський',
      4,
      5,
      JSON.stringify(['зручний підхід', 'підходить для початківців']),
      'По сухій дорозі доїхали без проблем. На фідер стабільно брав підлящик та карась, щука ганяла малька під очеретом на світанку.',
      '2026-10-18',
    ],
    [
      locIds['richka-styr-pidhaitsi'],
      u2,
      'Сергій Луцький',
      5,
      3,
      JSON.stringify(['сильна течія']),
      'Добра руслова яма, але після дощів берег в’язкий. Потрібна важка годівниця, дрібного менше, зате трапляється гарний лящ.',
      '2026-10-16',
    ],
    [
      locIds['teremno-lutsk'],
      u2,
      'Сергій Луцький',
      3,
      4,
      JSON.stringify(['підходить для початківців', 'багато дрібної', 'зручний підхід']),
      'Зручно приїхати міським транспортом. Багато дрібного карасика й окуня - добрий варіант для тренувань.',
      '2026-10-14',
    ],
    [
      locIds['ozero-sviate-shchytynska-volia'],
      u3,
      'Ігор Ковельський',
      5,
      4,
      JSON.stringify(['потрібен човен']),
      'Дуже чиста вода, з берега ловити складно через очерет, а от із човна по звалу впевнено працює окунь і щука.',
      '2026-10-05',
    ],
    [
      locIds['ozero-domashnie-liubokhyny'],
      u3,
      'Ігор Ковельський',
      4,
      3,
      JSON.stringify(['рідко клює', 'підходить для початківців']),
      'Спокійна водойма прямо біля села. Вранці добре відгукнувся лин на черв’яка біля трави.',
      '2026-10-09',
    ],
    [
      locIds['ozero-svityaz-shatsk'],
      u1,
      'Олександр Волинський',
      5,
      4,
      JSON.stringify(['потрібен човен']),
      'Кристальна вода, риба стоїть обережно на бровках 7–11 метрів. Працює тонкий повідець і відвідний поводок по окуню.',
      '2026-10-17',
    ],
    [
      locIds['ozero-krychevychi'],
      u3,
      'Ігор Ковельський',
      5,
      4,
      JSON.stringify(['платна', 'зручний підхід', 'підходить для початківців']),
      'Доглянуті сектори та помости. За добу взяли трьох коропів від 4 до 7 кг на фруктові бойли, усіх відпустили.',
      '2026-10-18',
    ],
    [
      locIds['stavok-boholyuby'],
      u2,
      'Сергій Луцький',
      4,
      4,
      JSON.stringify(['платна', 'зручний підхід']),
      'Близько до Луцька, чистий берег. Зранку на метод-фідер добре відгукувався короп до 2 кг.',
      '2026-10-12',
    ],
  ];
  for (const r of seedReviews) {
    insertReview.run(...r, now);
  }

  // Fish species library
  const insertSpecies = db.prepare(`
    INSERT INTO fish_species (
      slug, name_uk, latin_name, category, min_size_cm, daily_note, body_shape,
      has_barbels, scale_type, identifying_features, best_season, preferred_depth,
      recommended_baits, recommended_tackle, location_slugs
    ) VALUES (
      @slug, @name_uk, @latin_name, @category, @min_size_cm, @daily_note, @body_shape,
      @has_barbels, @scale_type, @identifying_features, @best_season, @preferred_depth,
      @recommended_baits, @recommended_tackle, @location_slugs
    )
  `);

  const speciesList = [
    {
      slug: 'karas-sribliastyi',
      name_uk: 'Карась сріблястий',
      latin_name: 'Carassius gibelio',
      category: 'мирна',
      min_size_cm: 0,
      daily_note: 'Мінімальний розмір не нормується; враховується до загальної добової норми 3 кг.',
      body_shape: 'високе-плоске',
      has_barbels: 0,
      scale_type: 'крупна',
      identifying_features: 'Високе сріблясте тіло без вусиків у кутках рота, крупна щільна луска, довгий спинний плавець.',
      best_season: 'Квітень – Жовтень',
      preferred_depth: '0.8 – 2.2 м (прогріте мілководдя, край очерету)',
      recommended_baits: 'Черв’як, опариш, манка, перловка, кукурудза',
      recommended_tackle: 'Поплавкова вудка, легкий фідер',
      location_slugs: JSON.stringify([
        'starytsi-styru-pidhaitsi',
        'teremno-lutsk',
        'ozero-domashnie-liubokhyny',
        'ozero-lyutsymer-shatsk',
        'stavok-boholyuby',
        'richka-turiia-kovel',
      ]),
    },
    {
      slug: 'shchuka-zvychaina',
      name_uk: 'Щука звичайна',
      latin_name: 'Esox lucius',
      category: 'хижак',
      min_size_cm: 50,
      daily_note: 'Мінімальний дозволений розмір до вилову: 50 см. Дотримуйтесь нерестової заборони на щуку.',
      body_shape: 'витягнуте',
      has_barbels: 0,
      scale_type: 'дрібна',
      identifying_features: 'Подовжене торпедоподібне тіло, приплюснута паща з гострими зубами, спинний та анальний плавці зміщені назад.',
      best_season: 'Березень, Вересень – Листопад',
      preferred_depth: '1.5 – 5.5 м (бровки, затоки, коряжник)',
      recommended_baits: 'Силіконові віброхвости, коливні блешні, воблери мінноу, живець',
      recommended_tackle: 'Спінінг тестом 7–28 г, металевий або флюорокарбоновий повідець',
      location_slugs: JSON.stringify([
        'starytsi-styru-pidhaitsi',
        'richka-styr-pidhaitsi',
        'ozero-sviate-shchytynska-volia',
        'ozero-domashnie-liubokhyny',
        'ozero-svityaz-shatsk',
        'ozero-pulemetske',
        'ozero-turske',
        'richka-prypiat-liubeshiv',
        'richka-turiia-kovel',
      ]),
    },
    {
      slug: 'okun-zvychainyi',
      name_uk: 'Окунь звичайний',
      latin_name: 'Perca fluviatilis',
      category: 'хижак',
      min_size_cm: 0,
      daily_note: 'Мінімальний розмір не лімітується; входить у загальну добову норму 3 кг.',
      body_shape: 'веретеноподібне',
      has_barbels: 0,
      scale_type: 'дрібна',
      identifying_features: 'Темні поперечні смуги на боках, червоні черевні й анальний плавці, колючий спинний плавець із чорною плямою.',
      best_season: 'Цілорічно (пік: Травень – Жовтень)',
      preferred_depth: '1.0 – 6.0 м (піщані свали, межа трави)',
      recommended_baits: 'Мікроджиг, обертові блешні №1–2, черв’як',
      recommended_tackle: 'Ультралайт або лайт спінінг',
      location_slugs: JSON.stringify([
        'teremno-lutsk',
        'starytsi-styru-pidhaitsi',
        'ozero-sviate-shchytynska-volia',
        'ozero-svityaz-shatsk',
        'ozero-pisochne-melnyky',
        'ozero-turske',
        'richka-turiia-kovel',
      ]),
    },
    {
      slug: 'liashch',
      name_uk: 'Лящ (підлящик)',
      latin_name: 'Abramis brama',
      category: 'мирна',
      min_size_cm: 30,
      daily_note: 'Мінімальний дозволений розмір до вилову: 30 см на річках та озерах області.',
      body_shape: 'високе-плоске',
      has_barbels: 0,
      scale_type: 'крупна',
      identifying_features: 'Високе, сильно стиснуте з боків тіло, висувний рот спрямований донизу, довгий анальний плавець.',
      best_season: 'Травень – Жовтень',
      preferred_depth: '2.5 – 8.0 м (руслові ями, нижні бровки)',
      recommended_baits: 'Опариш з мотилем, гнойовий черв’як, горох',
      recommended_tackle: 'Фідер із годівницею 50–90 г',
      location_slugs: JSON.stringify([
        'richka-styr-pidhaitsi',
        'starytsi-styru-pidhaitsi',
        'ozero-svityaz-shatsk',
        'ozero-pulemetske',
        'ozero-lyutsymer-shatsk',
        'richka-prypiat-liubeshiv',
      ]),
    },
    {
      slug: 'korop-sazan',
      name_uk: 'Короп (сазан)',
      latin_name: 'Cyprinus carpio',
      category: 'всеїдна',
      min_size_cm: 30,
      daily_note: 'Мінімальний дозволений розмір до вилову: 30 см. На платних спортивних водоймах діють правила орендаря.',
      body_shape: 'високе-плоске',
      has_barbels: 1,
      scale_type: 'крупна',
      identifying_features: 'Масивне тіло із золотисто-бронзовою крупною лускою, дві пари вусиків на верхній губі.',
      best_season: 'Травень – Вересень',
      preferred_depth: '1.8 – 5.0 м (перепади глибин, очерет)',
      recommended_baits: 'Кукурудза, варений горох, бойли, пелетс',
      recommended_tackle: 'Коропова або метод-фідерна снасть',
      location_slugs: JSON.stringify([
        'ozero-krychevychi',
        'stavok-boholyuby',
        'teremno-lutsk',
        'ozero-domashnie-liubokhyny',
      ]),
    },
    {
      slug: 'sudak-zvychainyi',
      name_uk: 'Судак звичайний',
      latin_name: 'Sander lucioperca',
      category: 'хижак',
      min_size_cm: 42,
      daily_note: 'Мінімальний дозволений розмір до вилову: 42 см.',
      body_shape: 'витягнуте',
      has_barbels: 0,
      scale_type: 'дрібна',
      identifying_features: 'Струнке сіро-зелене тіло з темними смугами на спині, два розділені спинні плавці, виражені ікла.',
      best_season: 'Травень – Листопад',
      preferred_depth: '3.5 – 10.0 м (тверде піщано-кам’янисте дно, бровки)',
      recommended_baits: 'Вузькі силіконові віброхвости, мандула, поролонова рибка',
      recommended_tackle: 'Джиговий спінінг швидкого строю',
      location_slugs: JSON.stringify([
        'ozero-pulemetske',
        'ozero-krychevychi',
        'richka-styr-pidhaitsi',
        'richka-prypiat-liubeshiv',
      ]),
    },
    {
      slug: 'plitka',
      name_uk: 'Плітка (плотва)',
      latin_name: 'Rutilus rutilus',
      category: 'мирна',
      min_size_cm: 0,
      daily_note: 'Мінімальний розмір не лімітується; входить у добову норму 3 кг.',
      body_shape: 'веретеноподібне',
      has_barbels: 0,
      scale_type: 'крупна',
      identifying_features: 'Сріблясте видовжене тіло, оранжево-червона райдужка ока та червонуваті нижні плавці.',
      best_season: 'Березень – Жовтень',
      preferred_depth: '1.2 – 4.0 м',
      recommended_baits: 'Опариш, тісто, перловка, мотиль',
      recommended_tackle: 'Поплавкова вудка, пікер, легкий фідер',
      location_slugs: JSON.stringify([
        'starytsi-styru-pidhaitsi',
        'richka-styr-pidhaitsi',
        'teremno-lutsk',
        'ozero-sviate-shchytynska-volia',
        'ozero-svityaz-shatsk',
        'ozero-pisochne-melnyky',
        'richka-turiia-kovel',
      ]),
    },
    {
      slug: 'lyn',
      name_uk: 'Линок',
      latin_name: 'Tinca tinca',
      category: 'мирна',
      min_size_cm: 20,
      daily_note: 'Мінімальний дозволений розмір до вилову: 20 см.',
      body_shape: 'веретеноподібне',
      has_barbels: 1,
      scale_type: 'дрібна',
      identifying_features: 'Оливково-зелене товсте тіло зі слизом і дрібною лускою, округлі темні плавці, короткі вусики в кутках рота.',
      best_season: 'Травень – Серпень',
      preferred_depth: '1.0 – 2.5 м (зарослі вікна латаття й очерету)',
      recommended_baits: 'Черв’як гнойовий, опариш, сирний кубик, кукурудза',
      recommended_tackle: 'Поплавкова вудка з міцною волосінню 0.18–0.22 мм',
      location_slugs: JSON.stringify([
        'starytsi-styru-pidhaitsi',
        'ozero-domashnie-liubokhyny',
        'ozero-sviate-shchytynska-volia',
        'ozero-lyutsymer-shatsk',
        'ozero-turske',
      ]),
    },
    {
      slug: 'som-yevropeiskyi',
      name_uk: 'Сом європейський',
      latin_name: 'Silurus glanis',
      category: 'хижак',
      min_size_cm: 80,
      daily_note: 'Мінімальний дозволений розмір до вилову: 80 см. Забороняється вилов на зимувальних ямах.',
      body_shape: 'придонне-довге',
      has_barbels: 1,
      scale_type: 'без луски',
      identifying_features: 'Голе тіло без луски, широка плоска голова, два довгі вуси на верхній щелепі та чотири короткі на нижній.',
      best_season: 'Червень – Вересень (сутінки та ніч)',
      preferred_depth: '3.5 – 7.0 м (руслові ями)',
      recommended_baits: 'Виповзок, живець, печінка',
      recommended_tackle: 'Потужна донна снасть або квок',
      location_slugs: JSON.stringify([
        'richka-styr-pidhaitsi',
        'richka-prypiat-liubeshiv',
        'ozero-lyutsymer-shatsk',
      ]),
    },
  ];

  for (const sp of speciesList) {
    insertSpecies.run(sp);
  }

  // Seed catches across Volyn locations and pressure buckets
  const insertCatch = db.prepare(`
    INSERT INTO catches (
      location_id, user_id, species_name, weight_kg, length_cm, count, bait, tackle,
      lat, lng, privacy, author_name, pressure_mmhg, air_temp_c, water_temp_c,
      depth_m, wind_ms, depth_source, notes, photo_url, caught_at, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const seedCatches = [
    [
      locIds['starytsi-styru-pidhaitsi'],
      u1,
      'Карась сріблястий',
      1.85,
      24,
      6,
      'Черв’як + опариш',
      'Фідер',
      50.7124,
      25.3842,
      'public',
      'Олександр Волинський',
      748,
      16.0,
      13.5,
      1.8,
      2.1,
      'вимір',
      'Рівний тиск 748 мм, впевнений ранковий кльов.',
      null,
      '2026-10-18T08:15:00',
    ],
    [
      locIds['starytsi-styru-pidhaitsi'],
      u1,
      'Щука звичайна',
      2.3,
      61,
      1,
      'Силікон 3.5"',
      'Спінінг',
      50.7112,
      25.3821,
      'zone',
      'Олександр Волинський',
      750,
      14.0,
      13.2,
      2.3,
      2.5,
      'вимір',
      'Взяла на вході до стариці, точка у режимі наближеної зони.',
      null,
      '2026-10-14T07:40:00',
    ],
    [
      locIds['richka-styr-pidhaitsi'],
      u1,
      'Лящ (підлящик)',
      3.1,
      36,
      4,
      'Бутерброд (мотиль+опариш)',
      'Фідер',
      50.7079,
      25.3746,
      'private',
      'Олександр Волинський',
      749,
      15.0,
      12.0,
      4.1,
      3.0,
      'вимір',
      'Приватна руслова точка нижче повороту.',
      null,
      '2026-10-19T09:10:00',
    ],
    [
      locIds['teremno-lutsk'],
      u2,
      'Карась сріблястий',
      0.95,
      18,
      5,
      'Перловка',
      'Поплавок',
      50.7448,
      25.3891,
      'public',
      'Сергій Луцький',
      752,
      17.0,
      14.0,
      1.4,
      1.8,
      'оцінка',
      'Швидка ранкова сесія біля дамби.',
      null,
      '2026-10-15T16:20:00',
    ],
    [
      locIds['teremno-lutsk'],
      u2,
      'Окунь звичайний',
      0.6,
      19,
      4,
      'Мікроджиг 2"',
      'Спінінг',
      50.7440,
      25.3879,
      'friends',
      'Сергій Луцький',
      747,
      15.5,
      13.8,
      1.6,
      2.2,
      'оцінка',
      'Точка для друзів: активний окунь біля берегової бровки.',
      null,
      '2026-10-12T17:10:00',
    ],
    [
      locIds['ozero-sviate-shchytynska-volia'],
      u3,
      'Щука звичайна',
      2.8,
      66,
      1,
      'Коливна блешня',
      'Спінінг',
      51.7741,
      24.5405,
      'zone',
      'Ігор Ковельський',
      746,
      13.0,
      11.5,
      3.2,
      3.2,
      'оцінка',
      'Ловив із човна по межі трави.',
      null,
      '2026-10-05T08:00:00',
    ],
    [
      locIds['ozero-domashnie-liubokhyny'],
      u3,
      'Линок',
      1.4,
      29,
      2,
      'Гнойовий черв’як',
      'Поплавок',
      51.4917,
      24.3041,
      'public',
      'Ігор Ковельський',
      751,
      16.0,
      12.2,
      1.5,
      1.5,
      'оцінка',
      'Тихий ранок у вікнах очерету.',
      null,
      '2026-10-09T06:45:00',
    ],
    [
      locIds['ozero-svityaz-shatsk'],
      u1,
      'Окунь звичайний',
      1.7,
      26,
      6,
      'Відвідний поводок 2.5"',
      'Спінінг',
      51.5015,
      23.8442,
      'public',
      'Олександр Волинський',
      750,
      14.5,
      12.5,
      7.4,
      2.4,
      'вимір',
      'Стайний окунь на глибині 7.4 м, фіксували ехолотом.',
      null,
      '2026-10-17T10:30:00',
    ],
    [
      locIds['ozero-krychevychi'],
      u3,
      'Короп (сазан)',
      6.4,
      68,
      1,
      'Бойл полуниця-риба 18 мм',
      'Коропова',
      51.2830,
      24.9672,
      'public',
      'Ігор Ковельський',
      748,
      15.5,
      13.2,
      3.8,
      2.0,
      'вимір',
      'Взяв на світанку, зважений і відпущений у воду.',
      null,
      '2026-10-18T06:10:00',
    ],
    [
      locIds['richka-prypiat-liubeshiv'],
      u3,
      'Судак звичайний',
      1.9,
      54,
      1,
      'Віброхвіст 4" масло',
      'Спінінг',
      51.7724,
      25.5131,
      'zone',
      'Ігор Ковельський',
      744,
      13.5,
      11.8,
      4.5,
      2.9,
      'оцінка',
      'Вихід із руслової ями перед сутінками.',
      null,
      '2026-10-08T17:45:00',
    ],
    [
      locIds['starytsi-styru-pidhaitsi'],
      u2,
      'Плітка (плотва)',
      0.7,
      19,
      5,
      'Опариш',
      'Поплавок',
      50.7120,
      25.3838,
      'public',
      'Сергій Луцький',
      738,
      12.0,
      11.0,
      1.9,
      5.5,
      'оцінка',
      'Низький тиск і поривчастий вітер, клювало стримано.',
      null,
      '2026-09-24T10:00:00',
    ],
    [
      locIds['richka-styr-pidhaitsi'],
      u1,
      'Лящ (підлящик)',
      1.1,
      31,
      1,
      'Черв’як',
      'Фідер',
      50.7072,
      25.3735,
      'public',
      'Олександр Волинський',
      760,
      18.5,
      14.5,
      3.8,
      1.2,
      'вимір',
      'Високий тиск - активність помірна.',
      null,
      '2026-09-29T07:30:00',
    ],
  ];

  for (const c of seedCatches) {
    insertCatch.run(...c, now);
  }
}

module.exports = { seedIfEmpty };
