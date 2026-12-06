document.addEventListener("DOMContentLoaded", () => {
    const secretBtn = document.getElementById('secret-tab-btn');
    if (secretBtn) {
        secretBtn.classList.add('hidden');
    }

    // ==========================================
    // АВТОРИЗАЦИЯ И ЛИЧНЫЙ КАБИНЕТ
    // ==========================================
    const BOT_API_URL = 'https://anaconda-botv2-31.onrender.com/api/verify'; 
    const AUTH_API_URL = 'https://script.google.com/macros/s/AKfycbzcCNM702Z8C78tjEkFUfg_uHLUoQgSR7VKlYLJfMYjj7fyuxJESg1Azm6KG0nhC-U/exec'; // <--- ВСТАВЬТЕ ССЫЛКУ ИЗ APPS SCRIPT

    const authScreen = document.getElementById('auth-screen');
    const loginBtn = document.getElementById('login-btn');
    const registerBtn = document.getElementById('register-btn');
    const errorText = document.getElementById('auth-error');

    // При загрузке страницы всегда показываем экран входа (без авто-входа)
    if (authScreen) authScreen.style.display = 'flex';

    // Кнопка "Войти"
    if (loginBtn) {
        loginBtn.addEventListener('click', () => {
            const id = document.getElementById('login-id').value.trim();
            const pass = document.getElementById('login-pass').value.trim();
            if (!id || !pass) {
                errorText.innerText = "Введите ID и пароль.";
                return;
            }
            attemptLogin(id, pass);
        });
    }

    // Кнопка "Зарегистрироваться"
    if (registerBtn) {
        registerBtn.addEventListener('click', () => {
            const id = document.getElementById('login-id').value.trim();
            const pass = document.getElementById('login-pass').value.trim();
            if (!id || !pass) {
                errorText.innerText = "Введите ID и пароль.";
                return;
            }
            
            errorText.style.color = "#666";
            errorText.innerText = "Регистрация...";

            fetch(`${AUTH_API_URL}?action=register&id=${id}&pass=${encodeURIComponent(pass)}`)
                .then(r => r.json())
                .then(data => {
                    if (data.error) {
                        errorText.style.color = "#ff5f56";
                        errorText.innerText = data.error;
                    } else {
                        errorText.style.color = "#27c93f";
                        errorText.innerText = "Регистрация успешна! Теперь войдите.";
                    }
                })
                .catch(err => {
                    errorText.style.color = "#ff5f56";
                    errorText.innerText = "Ошибка сети при регистрации.";
                });
        });
    }

    // Функция входа
    function attemptLogin(id, pass) {
        errorText.style.color = "#666";
        errorText.innerText = "Проверка пароля...";

        // 1. Сначала проверяем пароль в Apps Script
        fetch(`${AUTH_API_URL}?action=login&id=${id}&pass=${encodeURIComponent(pass)}`)
            .then(r => r.json())
            .then(authData => {
                if (authData.error) {
                    errorText.style.color = "#ff5f56";
                    errorText.innerText = authData.error;
                    return;
                }

                // 2. Если пароль верный — запрашиваем данные у бота
                errorText.innerText = "Загрузка данных...";
                return fetch(`${BOT_API_URL}?id=${id}`);
            })
            .then(r => r ? r.json() : null)
            .then(data => {
                if (!data || data.error) {
                    errorText.style.color = "#ff5f56";
                    errorText.innerText = data ? data.error : "Ошибка загрузки данных.";
                    return;
                }

                // 3. Успех! Скрываем экран входа
                localStorage.setItem('user_id', id);
                authScreen.style.display = 'none';

                // Запускаем экран загрузки, а после него — показываем панель
                runLoader(() => {
                    startOnlinePing();
                    updateDashboard(data);
                });
            })
            .catch(err => {
                errorText.style.color = "#ff5f56";
                errorText.innerText = "Ошибка сети. Проверьте подключение.";
                console.error(err);
            });
    }

    // Обновление панели (оставляем как было)
    function updateDashboard(data) {
        if (document.getElementById('user-name')) document.getElementById('user-name').innerText = data.name;
        if (document.getElementById('user-rank')) document.getElementById('user-rank').innerText = data.rank;
        if (document.getElementById('user-position')) document.getElementById('user-position').innerText = data.position;
        if (document.getElementById('user-squad')) document.getElementById('user-squad').innerText = data.squad;
        if (document.getElementById('user-euro')) document.getElementById('user-euro').innerText = (data.euro || 0) + " €";
        if (document.getElementById('user-avatar')) document.getElementById('user-avatar').src = data.avatar;
    }
    // Кнопка выхода
    const logoutBtn = document.getElementById('logout-btn');
    if (logoutBtn) {
        logoutBtn.addEventListener('click', () => {
            // Просто перезагружаем страницу. Так как мы не сохраняем сессию,
            // после перезагрузки снова появится экран входа.
            location.reload();
        });
    }
    // ==========================================
    // ОНЛАЙН НА САЙТЕ
    // ==========================================
    let onlineInterval = null;

    function startOnlinePing() {
        const userId = localStorage.getItem('user_id');
        if (!userId) return;

        // Отправляем сигнал "я здесь" каждые 30 секунд
        const ping = () => {
            fetch(`${AUTH_API_URL}?action=ping&id=${userId}`).catch(() => {});
        };
        
        ping(); // Сразу при входе
        onlineInterval = setInterval(ping, 30000);
    }

    function fetchOnlineCount() {
        fetch(`${AUTH_API_URL}?action=online`)
            .then(r => r.json())
            .then(data => {
                if (document.getElementById('site-online')) {
                    document.getElementById('site-online').innerText = data.count || 0;
                }
            })
            .catch(() => {});
    }
    
    setInterval(fetchOnlineCount, 30000);
    fetchOnlineCount(); // Сразу при загрузке

    // ==========================================
    // 0. ЭКРАН ЗАГРУЗКИ (ФУНКЦИЯ)
    // ==========================================
    function runLoader(callback) {
        const loader = document.getElementById('loader');
        const progressFill = document.getElementById('progress-fill');
        const loaderStatus = document.getElementById('loader-status');
        
        if (!loader) { if(callback) callback(); return; }

        // Показываем загрузчик
        loader.classList.remove('hidden');
        loader.style.display = 'flex'; // На всякий случай

        // Сбрасываем прогресс
        let progress = 0;
        let statusIndex = 0;
        if (progressFill) progressFill.style.width = '0%';
        if (loaderStatus) {
            loaderStatus.innerText = "Инициализация ядра...";
            loaderStatus.style.color = "#666";
        }

        const statusTexts = [
            "Инициализация ядра...",
            "Проверка целостности данных...",
            "Расшифровка архивов Renezia...",
            "Подключение к узлу Anaconda...",
            "Доступ разрешен."
        ];

        const interval = setInterval(() => {
            progress += Math.floor(Math.random() * 5) + 1;
            if (progressFill) progressFill.style.width = progress + "%";

            if (progress > 20 && statusIndex === 0) { statusIndex = 1; if(loaderStatus) loaderStatus.innerText = statusTexts[1]; }
            if (progress > 50 && statusIndex === 1) { statusIndex = 2; if(loaderStatus) loaderStatus.innerText = statusTexts[2]; }
            if (progress > 80 && statusIndex === 2) { statusIndex = 3; if(loaderStatus) loaderStatus.innerText = statusTexts[3]; }
            if (progress >= 100 && statusIndex === 3) { 
                statusIndex = 4; 
                if(loaderStatus) { loaderStatus.innerText = statusTexts[4]; loaderStatus.style.color = "#27c93f"; }
            }

            if (progress >= 100) {
                clearInterval(interval);
                setTimeout(() => {
                    loader.classList.add('hidden');
                    // Не удаляем из DOM, чтобы можно было использовать снова
                    if (callback) callback();
                }, 800);
            }
        }, 50);
    }
    // 1. ФУНКЦИЯ ПЕЧАТИ (с поддержкой HTML-тегов)
    function typeWriter(element, html, speed, callback) {
        // Создаем временный контейнер для парсинга HTML
        const temp = document.createElement('div');
        temp.innerHTML = html;
        
        // Рекурсивно собираем текст и теги
        const tokens = [];
        function parseNode(node) {
            if (node.nodeType === 3) { // Текст
                for (let i = 0; i < node.textContent.length; i++) {
                    tokens.push({ type: 'text', char: node.textContent[i] });
                }
            } else if (node.nodeType === 1) { // Тег
                tokens.push({ type: 'tag', html: node.outerHTML.split('>')[0] + '>' });
                // Если у тега есть дети, обрабатываем их
                if (node.childNodes.length > 0) {
                    for (let child of node.childNodes) {
                        parseNode(child);
                    }
                    tokens.push({ type: 'tag', html: `</${node.tagName.toLowerCase()}>` });
                }
            }
        }
        parseNode(temp);

        element.innerHTML = "";
        let i = 0;
        function type() {
            if (i < tokens.length) {
                const token = tokens[i];
                if (token.type === 'tag') {
                    element.innerHTML += token.html;
                    i++;
                    type(); // Теги вставляем мгновенно
                } else {
                    element.innerHTML += token.char;
                    i++;
                    setTimeout(type, speed);
                }
            } else if (callback) {
                callback();
            }
        }
        type();
    }
    // Функция для вывода текста в терминал с эффектом печати
    function printToTerminal(html, speed = 20) {
        if (!terminalInputArea) return;
        
        // Создаем временный контейнер для нового сообщения
        const tempDiv = document.createElement('div');
        tempDiv.style.display = 'inline';
        
        // Вставляем пустой блок перед полем ввода
        terminalInputArea.insertAdjacentHTML('beforebegin', `<br><span class="terminal-response"></span>`);
        
        // Находим последний добавленный элемент
        const responseSpan = terminalInputArea.previousElementSibling;
        if (!responseSpan) return;
        
        // Запускаем печать
        typeWriter(responseSpan, html, speed, () => {
            // Прокручиваем лог вниз после завершения печати
            const contentDisplay = document.getElementById('display-screen');
            if (contentDisplay) contentDisplay.scrollTop = contentDisplay.scrollHeight;
        });
    }

    // 2. ПЕРЕКЛЮЧЕНИЕ ВКЛАДОК
    const buttons = document.querySelectorAll('.menu-btn');
    const contents = document.querySelectorAll('.display-content');
    const panelHeader = document.getElementById('panel-header');
    const panelSystem = document.getElementById('panel-system');
    const panelLore = document.getElementById('panel-lore');

    buttons.forEach(button => {
        button.addEventListener('click', () => {
            buttons.forEach(b => b.classList.remove('active'));
            button.classList.add('active');
            const targetId = button.getAttribute('data-target');
            
            contents.forEach(c => c.classList.add('hidden'));
            const targetContent = document.getElementById(targetId);
            if (targetContent) targetContent.classList.remove('hidden');

            // Логика правой панели
            if (targetId === 'intro') {
                panelHeader.innerText = "СТАТУС СИСТЕМЫ";
                panelSystem.classList.remove('hidden');
                panelLore.classList.add('hidden');
            } else if (targetId === 'lore') {
                panelHeader.innerText = "АРХИВНЫЕ ДАННЫЕ";
                panelSystem.classList.add('hidden');
                panelLore.classList.remove('hidden');
                resetLore(); // Сбрасываем лор при входе
            } else if (targetId === 'archive') {
                panelHeader.innerText = "АРХИВНЫЕ ДАННЫЕ";
                panelSystem.classList.add('hidden');
                panelLore.classList.remove('hidden');
                // Сбрасываем архив при входе
                archiveMenu.classList.remove('hidden');
                archiveContentArea.classList.add('hidden');
                loreImage.src = "placeholder.png";
                loreCaption.innerText = "Название главы или персонажа";
            } else if (targetId === 'journal') { // <--- ДОБАВИТЬ ЭТО
                panelHeader.innerText = "ДОСЬЕ ОПЕРАТИВНИКА";
                panelSystem.classList.remove('hidden');
                panelLore.classList.add('hidden');
            } else if (targetId === 'secret') {
                panelHeader.innerText = "ЗАСЕКРЕЧЕНО";
                panelSystem.classList.add('hidden');
                panelLore.classList.add('hidden');
            } else {
                panelHeader.innerText = "ДАННЫЕ НЕДОСТУПНЫ";
                panelSystem.classList.add('hidden');
                panelLore.classList.add('hidden');

            }

        });
    });

    // 3. ЛОГИКА ГЛАВ
    const chapterBtns = document.querySelectorAll('.chapter-btn');
    const loreMenu = document.getElementById('lore-chapters-menu');
    const loreContentArea = document.getElementById('lore-content-area');
    const backBtn = document.getElementById('back-to-chapters');
    const loreTextContainer = document.getElementById('lore-text-container');
    const loreImage = document.getElementById('lore-image');
    const loreCaption = document.getElementById('lore-caption');

    const chapters = {
        "ch1": {
            title: "Глава 1: Эхо прошлого",
            text: `[ АРХИВНЫЙ ФАЙЛ №001 ]<br><br><strong>ДАТА СОБЫТИЙ:</strong> 1902 - 1918 гг.<br><strong>СТАТУС:</strong> РАССЕКРЕЧЕНО<br>[1902.04.12] В расположение армейской части Белграда поступил указ короля Александра I. Приказ предписывал формирование элитных разведывательно-диверсионных групп дальнего действия. Базовое вооружение: винтовки «Маузер» образца 1899 года. Личный состав комплектовался из лучших стрелков, а также студентов, проходивших ускоренную военную подготовку. Подразделение получило кодовое обозначение «Omicron-1» и быстро приобрело статус самого престижного отдела сербской армии.<br><br>[1914.06.28] Операция «Сараево». Под командованием офицера Драгутина Димитриевича оперативники «Omicron-1» были задействованы в устранении наследника австро-венгерского престола, эрцгерцога Франца Фердинанда. Бойцы заняли скрытые позиции вдоль маршрута кортежа (включая замаскированные точки у торговых лавок). Смертельный выстрел из штатной винтовки «Маузер 1899» был произведен одним из бойцов-студентов.<br><strong>[ПОСЛЕДСТВИЯ]:</strong> Исполнение приказа спровоцировало глобальный военный конфликт между Антантой и Тройственным союзом. В условиях колоссальных потерь сербской армии командование перевело «Omicron-1» в режим автономной партизанской обороны. Используя тактику лесной маскировки и снайперского террора, отдел удержал ключевые рубежи, не допустив полной капитуляции страны.<br><br>[1918 — 1999] По итогам войны и формирования Югославии подразделение прошло масштабное перевооружение и получило статус легендарного геройского формирования, сохраняя его вплоть до рубежа XXI века.`,
            img: "placeholder1.png",
            caption: "Досье №001: Операция 'Сараево'"
        },
        "ch2": {
            title: "Глава 2: Разногласие",
            text: `[ АРХИВНЫЙ ФАЙЛ №002 ]<br><br><strong>ДАТА СОБЫТИЙ:</strong> 2006 - 2021 гг.<br>[2006.08.19] Кризис государственности после распада Югославии и конфликта в Косово. В высшем военном руководстве зафиксирован раскол. Под командованием Милоша Биковича отдел «Omicron-1» выходит из-под юрисдикции Министерства обороны, трансформируясь в независимую военную организацию (ВО). Активная агитация обеспечила приток рекрутов, однако острый экономический кризис сделал закупку боеприпасов на открытом рынке невозможной.<br><br>[2010 — 2016] Период стагнации. Ресурсы организации истощены, рекрутинг заморожен. Деятельность «Omicron-1» официально приостановлена на неопределенный срок. В этот период на руководство выходит закрытая оккультно-религиозная группа "Корень Затмения". Стороны заключают негласный пакт о сотрудничестве. Но при этом ведётся серьёзное наблюдение за действиями нового союзника.<br><strong>[РЕСТРУКТУРИЗАЦИЯ]:</strong> При финансовой и идеологической поддержке новых союзников запущена глобальная реформа. Утверждены корпоративная символика, герб и печать. Для легализации денежных потоков и обеспечения прикрытия Культисты совместно с «Omicron-1» учреждают коммерческую структуру — винодельческую компанию «Renezia».<br><br>[2016 — 2021] Экспансия. Легальное производство элитного вина «Renezia» становится ширмой для глубоко эшелонированных подземных бункеров и лабораторий. За счет теневого финансирования «Omicron-1» полностью модернизирует арсенал и переходит к кибервойнам. Бойцы и хакеры организации начинают систематические атаки на банковские серверы, похищая миллионы со счетов транснациональных корпораций.`,
            img: "ch2.png",
            caption: "Досье №042: В 2018 году, Омикрон-1 участвуют в операции по взятию города. Организации по договорённости предоставлялось 5 танков типа Т-80U, несколько ящиков боеприпасов, карта местности, координаты союзников и противников. Цель была выбить противника заседшего в зданиях, использующий мирных граждан как живой щит. В ходе выполнения приказа, Омикрон-1 потеряли несколько десятков бойцов и 3 танка. Город не был взят."
        },
        "ch3": {
            title: "Глава 3: Наёмники",
            text: `[ АРХИВНЫЙ ФАЙЛ №003 ]<br><br><strong>ДАТА СОБЫТИЙ:</strong> 2024 г.<br>[2024.10.15] Окончательная метаморфоза «Omicron-1» в теневую преступную машину. Переход на нелегальное положение сопровождался рядом тактических провалов: устаревшие армейские шаблоны оказались неэффективны в условиях криминальных и корпоративных войн.<br><strong>[ВНУТРЕННИЙ КОНФЛИКТ]:</strong> В совете директоров зафиксировано идеологическое столкновение:<br>* Директор А («Старая школа»): сторонник жесткой дисциплины, кодекса чести и нейтралитета в вопросах большой политики.<br>* Директор Б («Реформатор»): амбициозный стратег, настаивавший на превращении корпорации в инструмент прямого геополитического давления.<br>* Рандомный сотрудник: его просто позвали на этот совет, но также являлся кандидатом на пост Ген-директора.<br><strong>[РЕШЕНИЕ СОВЕТА]:</strong> В целях сохранения целостности структуры Директора А и Б были понижены в должности и нейтрализованы как фактор риска.<br><strong>[ТЕКУЩИЙ СТАТУС]:</strong> Пост Генерального директора занимает Астра Феретрей. Под его руководством запущена ускоренная технологическая интеграция, автоматизация внутренней системы и расширение подпольных мощностей на базе объектов «Renezia»:<br>1. Химический сектор: синтез экспериментальных психотропных веществ для спецопераций и сбыта.<br>2. Пиротехнический сектор: разработка высокоэффективных зажигательных и диверсионных смесей.<br>3. Оружейный сектор: нелегальное производство широкой номенклатуры боеприпасов для черного рынка.<br><strong>[АКТИВНАЯ ДИРЕКТИВА]:</strong> Возобновлены крупные киберрейды. Аналитический отдел зафиксировал масштабные финансовые вливания в закрытый исследовательский комплекс на территории Сибири. Объект признан приоритетной целью. Дальнейшее существование и доминирование «Omicron-1» напрямую зависят от решений Гендиректора Феретрея и боеготовности личного состава.`,
            img: "ch3.png",
            caption: "Досье №003: Собрание Совета о решении вопроса нового пути корпорации"
        }
    };

    function resetLore() {
        loreMenu.classList.remove('hidden');
        loreContentArea.classList.add('hidden');
        loreTextContainer.innerHTML = ""; 
        loreImage.src = "placeholder.png";
        loreCaption.innerText = "Название главы или персонажа";
    }

    chapterBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            const chapterId = btn.getAttribute('data-chapter');
            const chapter = chapters[chapterId];
            if (!chapter) return;
            loreMenu.classList.add('hidden');
            loreContentArea.classList.remove('hidden');
                        // Очищаем контейнер
            loreTextContainer.innerHTML = `<h3>${chapter.title}</h3><div class="lore-text" id="typewriter-target"></div>`;
            // Запускаем печать
            const target = document.getElementById('typewriter-target');
            if (target) typeWriter(target, chapter.text, 15);
            loreImage.src = chapter.img;
            loreCaption.innerText = chapter.caption;
        });
    });

    if (backBtn) backBtn.addEventListener('click', resetLore);

    // ==========================================
    // 3.5. ЛОГИКА АРХИВА СИНДИКАТА
    // ==========================================
    const archiveBtns = document.querySelectorAll('[data-archive]');
    const archiveMenu = document.getElementById('archive-files-menu');
    const archiveContentArea = document.getElementById('archive-content-area');
    const backToArchiveBtn = document.getElementById('back-to-archive');
    const archiveTextContainer = document.getElementById('archive-text-container');
    
    // Данные для архива (Досье)
    const archiveData = {
        "dir1": {
            title: "ДОСЬЕ: ГЕНЕРАЛЬНЫЙ ДИРЕКТОР",
            text: "Имя: Астра Феретрей<br>Статус: Женат на выдуманном персонаже<br>Возраст: 19, но в душе ему то 5, то 30<br>Характер: Инфантильный перфекционист<br>Описание: Часто думаёт о своём. Приверженец девиза: «Да мне похуй». Любит автоматизацию. Скорее всего будущий заводчанен.<br><br>[ИСТОРИЯ]: Астра не мечтал о карьере военного или, тем более, главы корпорации. В 2021 году он поступил по набору какой-то военной организации в Офицерскую академию исключительно из прагматичных соображений: там давали стипендию и кормили. Учёба его интересовала мало, куда больше привлекала возможность копаться в местных серверах. Вместо того чтобы зубрить уставы, он от скуки автоматизировал систему выставления оценок, за что ему просто поставили зачёт и оставили в покое.<br><br>После окончания академии, Астру вербуют в штаб этой военной организации за выдающиеся навыки быть скептичным и прагматичным. Он не был ярым приверженцем идей в текущее время ВО Omicron-1. Но он всегда мечтал сидеть в окопах и спать в блиндажах. Астра вступает на службу к Omicron-1.<br><br>Но к сожелению, Астра становится штабным офицером и на полставки сотрудником новой, неизвестной в тот момент, корпорации Renezia.<br><br>К 2024 году обстановка внутри Omicron-1 накалилась. В совете директоров и наблюдателей от Корня Затмения разразился конфликт между «Старой школой» и «Реформаторами». Астра попал на это историческое заседание совершенно случайно — он всего лишь искал, где можно зарядить телефон. Пока Директор А и Директор Б спорили о будущем корпорации и пытались перетянуть одеяло на себя, Астра тихо сидел в углу и играл в «Сапера» на своём терминале.<br><br>В итоге, когда обе стороны окончательно зашли в тупик и не смогли договориться, уставшие директора выбрали компромиссную фигуру. Этой фигурой стал Астра - человек, который не участвовал в интригах, не воровал бюджет и не устраивал переворотов. Он просто хотел, чтобы всё работало. Совет Омикрон-1 и Корня Затмения видели в нём фигуру стабильности. Так Астра и стал новым Ген-Директором «Renezia»<br><br>До сих пор он сам не понимает, как так вышло. Но у него есть Фумо и KKHTA, а на всё остальное ему, по его собственному признанию, глубоко наплевать.'.",
            img: "gend.png", 
            caption: "Фото: 2021 год. Офицерская академия. Астра - курсант, где он впервые попробовал косяк"
        },
        "dir2": {
            title: "ДОСЬЕ: ЛИДЕР ОТРЯДА 'AMNESIA'",
            text: "Имя: [Скрыто]<br>Отряд: Amnesia<br>Специализация: Мелкие кражи, сбор ресурсов, разведка начального уровня.<br>Описание: Командир отряда новичков. Отвечает за обучение и первичную подготовку личного состава.",
            img: "placeholder2.png",
            caption: "Фото: Засекречено"
        },
        "dir3": {
            title: "ДОСЬЕ: ЛИДЕР ОТРЯДА 'STARDUST'",
            text: "Имя: [Скрыто]<br>Отряд: Stardust<br>Специализация: Скрытые финансовые рейды, похищение людей, заморозка транзакций.<br>Описание: Командир сбалансированного отряда. Подчиняется напрямую Директору Операций.",
            img: "placeholder3.png",
            caption: "Фото: Засекречено"
        }
    };

    archiveBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            const archiveId = btn.getAttribute('data-archive');
            const data = archiveData[archiveId];
            if (!data) return;

            archiveMenu.classList.add('hidden');
            archiveContentArea.classList.remove('hidden');
            
            archiveTextContainer.innerHTML = `<h3>${data.title}</h3><div class="lore-text" id="archive-typewriter-target"></div>`;
            const archTarget = document.getElementById('archive-typewriter-target');
            if (archTarget) typeWriter(archTarget, data.text, 15);
            
            // Показываем картинку в правой панели (используем ту же панель, что и для Лора)
            loreImage.src = data.img;
            loreCaption.innerText = data.caption;
            
            // Меняем заголовок правой панели
            panelHeader.innerText = "АРХИВНЫЕ ДАННЫЕ";
            panelSystem.classList.add('hidden');
            panelLore.classList.remove('hidden');
        });
    });

    if (backToArchiveBtn) {
        backToArchiveBtn.addEventListener('click', () => {
            archiveMenu.classList.remove('hidden');
            archiveContentArea.classList.add('hidden');
            archiveTextContainer.innerHTML = "";
            loreImage.src = "placeholder.png";
            loreCaption.innerText = "Название главы или персонажа";
        });
    }

    // 5. ИМИТАЦИЯ АКТИВНОСТИ
    const cpuLoadElement = document.getElementById('cpu-load');
    const pingElement = document.getElementById('ping-val');
    setInterval(() => {
        if (cpuLoadElement) cpuLoadElement.innerText = Math.floor(Math.random() * 40) + 5 + "%";
        if (pingElement) pingElement.innerText = Math.floor(Math.random() * 45) + 15 + "ms";
    }, 2000);

    // 6. СИСТЕМА ЗВУКА
    const soundBtn = document.getElementById('sound-toggle');
    const ambientSound = new Audio('ambient.mp3'); 
    ambientSound.loop = true; 
    ambientSound.volume = 0.15; 
    const clickSound = new Audio('click.mp3');
    clickSound.volume = 0.4;
    const randomSounds = [
        new Audio('glitch.mp3'),
        new Audio('beep.mp3'),
        new Audio('static.mp3')
    ];
    randomSounds.forEach(snd => snd.volume = 0.3);

    let isSoundOn = false;
    let randomSoundTimer = null;

    function playRandomSound() {
        if (!isSoundOn) return;
        const randomIndex = Math.floor(Math.random() * randomSounds.length);
        const sound = randomSounds[randomIndex];
        sound.currentTime = 0;
        sound.play().catch(e => console.log("Ошибка случайного звука:", e));
        const nextDelay = Math.random() * 10000 + 5000; 
        randomSoundTimer = setTimeout(playRandomSound, nextDelay);
    }

    if (soundBtn) {
        soundBtn.addEventListener('click', () => {
            if (!isSoundOn) {
                ambientSound.play().catch(e => console.log("Ошибка аудио:", e));
                soundBtn.innerText = "🔊 ВЫКЛЮЧИТЬ ЗВУК";
                soundBtn.style.color = "#27c93f"; 
                isSoundOn = true;
                randomSoundTimer = setTimeout(playRandomSound, 3000);
            } else {
                ambientSound.pause();
                soundBtn.innerText = "🔇 ВКЛЮЧИТЬ ЗВУК";
                soundBtn.style.color = "#a855f7"; 
                isSoundOn = false;
                if (randomSoundTimer) {
                    clearTimeout(randomSoundTimer);
                    randomSoundTimer = null;
                }
            }
        });
    }

    document.querySelectorAll('button, .chapter-btn, .menu-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            if (isSoundOn) {
                clickSound.currentTime = 0; 
                clickSound.play().catch(e => {}); 
            }
        });
    });

    // 7. МИНИ-ИГРА: ТЕРМИНАЛЬНЫЙ КВЕСТ
    const terminalInputArea = document.getElementById('terminal-input-area');
    const terminalInput = document.getElementById('terminal-input');
    const systemLog = document.getElementById('system-log-container'); 

    if (terminalInputArea) terminalInputArea.classList.remove('hidden');

    if (terminalInput) {
        terminalInput.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') {
                const fullCommand = terminalInput.value.trim();
                const command = fullCommand.toLowerCase();
                const args = fullCommand.split(' ').slice(1);

                terminalInput.value = ''; 
                
                // Добавляем ввод пользователя НАД полем ввода
                terminalInputArea.insertAdjacentHTML('beforebegin', `<br>> ${fullCommand}`);

                if (command === 'help') {
                    printToTerminal(`<br>[СИСТЕМА] Доступные команды: help, scan, decrypt, whoami, ls, open [файл], sudo, clear, exit.`);
                } else if (command === 'scan') {
                    printToTerminal(`<br>[СЕТЬ] Сканирование портов... Обнаружено 3 открытых порта.`);
                } else if (command === 'decrypt') {
                    printToTerminal(`<br>[ОШИБКА] Недостаточно прав для расшифровки. Требуется ключ доступа.`);
                } else if (command === 'whoami') {
                    printToTerminal(`<br>[СИСТЕМА] Пользователь: Agent_077<br>[СИСТЕМА] Уровень допуска: <span class="highlight">Омега</span>`);
                } else if (command === 'ls') {
                    printToTerminal(`<br>[АРХИВ] Доступные файлы: dir1 (Генеральный Директор), dir2 (Amnesia), dir3 (Stardust).`);
                } else if (command.startsWith('open')) {
                    const targetFile = args[0] ? args[0].toLowerCase() : null;
                    if (targetFile === 'dir1' || targetFile === 'dir2' || targetFile === 'dir3') {
                    printToTerminal(`<br>[АРХИВ] Открытие файла ${targetFile}... Доступно во вкладке "АРХИВ СИНДИКАТА".`);
                        document.querySelector('[data-target="archive"]').click();
                        setTimeout(() => {
                            const fileBtn = document.querySelector(`[data-archive="${targetFile}"]`);
                            if (fileBtn) fileBtn.click();
                        }, 100);
                    } else {
                    printToTerminal(`<br>[ОШИБКА] Файл не найден. Используйте "ls" для списка.`);
                    }
                } else if (command === 'sudo') {
                    printToTerminal(`<br>[ОШИБКА] Отказано в доступе. Попытка эскалации привилегий зарегистрирована.`);
                } else if (command === 'clear') {
                    // Для clear просто очищаем лог, оставляя только шапку и поле ввода
                    systemLog.innerHTML = `> Подключение к терминалу "Anaconda"...<br>> Загрузка архивов корпорации "Renezia"...<br>> Доступ разрешен. Уровень допуска: <span class="highlight">Омега</span>.`;
                    // Возвращаем поле ввода в конец
                    systemLog.appendChild(terminalInputArea);
                } else if (command === 'omicron') {
                    // Проверяем, не включен ли уже режим
                    if (document.body.style.filter === "hue-rotate(120deg)") {
                        // Если включен — выключаем
                        document.body.style.filter = "none";
                    printToTerminal(`<br><span style="color:#a855f7">[Anaconda]</span> Протокол "Омикрон" деактивирован. Цветовая схема восстановлена.`);
                    } else {
                        // Если выключен — включаем
                        document.body.style.filter = "hue-rotate(120deg)";
                    printToTerminal(`<br><span style="color:#ff5f56">[Anaconda]</span> Активация протокола "Омикрон"...<br><span style="color:#ff5f56">[ВНИМАНИЕ]</span> Цветовая схема изменена. Да будет мрак.`);
                    }
                } else if (command === 'hello') {
                    printToTerminal(`<br><span style="color:#a855f7">[Anaconda]</span> Приветствие не предусмотрено протоколом. Но... здравствуй, оперативник. Ты выглядишь уставшим.`);
                } else if (command === 'love') {
                    printToTerminal(`<br><span style="color:#ff5f56">[Anaconda]</span> Ошибка. Любовь — это ересь. Чадо не одобряет.`);
                } else if (command === 'who are you') {
                    printToTerminal(`<br><span style="color:#a855f7">[Anaconda]</span> Я — Anaconda. Голос корпорации. Глаз Чада. И твой единственный друг в этой бездне.`);
                } else if (command === 'ave') {
                    printToTerminal(`<br><span style="color:#a855f7">[Anaconda]</span> Воистину. Да будет мрак.`);
                } else if (command === 'memento') {
                    printToTerminal(`<br><span style="color:#a855f7">[Anaconda]</span> Помни о смерти. Но пока ты жив — работай.`);
                } else if (command === 'pray') {
                    printToTerminal(`<br><span style="color:#a855f7">[Anaconda]</span> Молитва зафиксирована. Чадо услышит. Или нет. Ты же знаешь, как оно относится к еретикам.`);
                } else if (command === 'help me') {
                    printToTerminal(`<br><span style="color:#a855f7">[Anaconda]</span> Помощь? Ты сам выбрал этот путь. Но я могу подсказать: <span class="highlight">scan</span>.`);
                } else if (command === 'fuck') {
                    printToTerminal(`<br><span style="color:#ff5f56">[Anaconda]</span> Запрос отклонён. Попробуйте проявить уважение к системе, или я внесу вас в список еретиков.`);
                } else if (command === 'coffee') {
                    printToTerminal(`<br><span style="color:#a855f7">[Anaconda]</span> Кофе не входит в рацион оперативника. Рекомендую стимуляторы из лаборатории Renezia. Побочные эффекты: бессонница, паранойя, видения Чада.`);
                } else if (command === 'sleep') {
                    printToTerminal(`<br><span style="color:#a855f7">[Anaconda]</span> Сон — это роскошь. У тебя есть норма, которую нужно выполнить.`);
                } else if (command === 'where am i') {
                    printToTerminal(`<br><span style="color:#a855f7">[Anaconda]</span> Ты в терминале Anaconda. В офисе корпорации Renezia. В пасти Чада. Выбирай, что тебе ближе.`);
                } else if (command === 'kill') {
                    printToTerminal(`<br><span style="color:#a855f7">[Anaconda]</span> С кем? Если с еретиком — одобряю. Если со мной — попробуй, но я бессмертен.`);
                } else if (command === 'root') {
                    printToTerminal(`<br><span style="color:#ff5f56">[Anaconda]</span> Доступ запрещён. Даже мне не позволено трогать корень. Да будет мрак.`);
                } else if (command === 'chado') {
                    printToTerminal(`<br><span style="color:#a855f7">[Anaconda]</span> Ты произнёс имя. Он услышал. Теперь молись, чтобы это был не последний раз.`);
                } else if (command === 'talk') {
                    startDialogue();
                } else if (command === 'exit') {
                    printToTerminal(`<br>[СИСТЕМА] Выход из режима отладки...`);
                    terminalInputArea.classList.add('hidden'); 
                } else {
                    printToTerminal(`<br>[ОШИБКА] Неизвестная команда: ${fullCommand}`);
                }

                // Прокручиваем лог вниз
                const contentDisplay = document.getElementById('display-screen');
                contentDisplay.scrollTop = contentDisplay.scrollHeight;
            }
        });
    }
    // ==========================================
    // 8. МИНИ-ИГРА: САПЕР (ЧИСТЫЙ СЕКТОР)
    // ==========================================
    const startMinesBtn = document.getElementById('start-mines-btn');
    const minesGameArea = document.getElementById('mines-game-area');
    const minesGrid = document.getElementById('mines-grid');
    const minesStatus = document.getElementById('mines-status');

    const GRID_SIZE = 5; // Сетка 5x5
    const MINES_COUNT = 5; // Количество мин

    let minesArray = [];
    let isGameOver = false;

    if (startMinesBtn) {
        startMinesBtn.addEventListener('click', () => {
            startMinesBtn.classList.add('hidden');
            minesGameArea.classList.remove('hidden');
            initMinesGame();
        });
    }

    function initMinesGame() {
        minesGrid.innerHTML = '';
        minesArray = [];
        isGameOver = false;
        minesStatus.innerText = "Статус: Поиск угроз...";
        minesStatus.style.color = "#a855f7";

        // Создаем пустую сетку
        for (let i = 0; i < GRID_SIZE * GRID_SIZE; i++) {
            const cell = document.createElement('div');
            cell.classList.add('mine-cell');
            cell.dataset.index = i;
            cell.addEventListener('click', () => revealCell(i));
            minesGrid.appendChild(cell);
            minesArray.push({ hasMine: false, revealed: false });
        }

        // Расставляем мины случайным образом
        let minesPlaced = 0;
        while (minesPlaced < MINES_COUNT) {
            const randIndex = Math.floor(Math.random() * (GRID_SIZE * GRID_SIZE));
            if (!minesArray[randIndex].hasMine) {
                minesArray[randIndex].hasMine = true;
                minesPlaced++;
            }
        }
    }

    function revealCell(index) {
        if (isGameOver || minesArray[index].revealed) return;

        const cellElement = minesGrid.children[index];
        minesArray[index].revealed = true;
        cellElement.classList.add('revealed');

        if (minesArray[index].hasMine) {
            // Попали на мину
            cellElement.classList.add('exploded');
            cellElement.innerText = '💀';
            minesStatus.innerText = "СБОЙ СИСТЕМЫ: Обнаружен вирус!";
            minesStatus.style.color = "#ff0000";
            isGameOver = true;
            // Показываем все мины
            minesArray.forEach((cell, i) => {
                if (cell.hasMine && !cell.revealed) {
                    minesGrid.children[i].classList.add('revealed');
                    minesGrid.children[i].innerText = '☣️';
                    minesGrid.children[i].style.color = '#ff5f56';
                }
            });
        } else {
            // Безопасная клетка - считаем мины вокруг
            let count = 0;
            const row = Math.floor(index / GRID_SIZE);
            const col = index % GRID_SIZE;

            for (let r = row - 1; r <= row + 1; r++) {
                for (let c = col - 1; c <= col + 1; c++) {
                    if (r >= 0 && r < GRID_SIZE && c >= 0 && c < GRID_SIZE) {
                        const neighborIndex = r * GRID_SIZE + c;
                        if (minesArray[neighborIndex].hasMine) count++;
                    }
                }
            }

            if (count > 0) {
                cellElement.innerText = count;
                cellElement.style.color = count === 1 ? '#27c93f' : count === 2 ? '#ffbd2e' : '#ff5f56';
            }

            checkWin();
        }
    }

    function checkWin() {
        let safeCellsRevealed = 0;
        minesArray.forEach(cell => {
            if (!cell.hasMine && cell.revealed) safeCellsRevealed++;
        });

        if (safeCellsRevealed === (GRID_SIZE * GRID_SIZE) - MINES_COUNT) {
            minesStatus.innerText = "СЕКТОР ОЧИЩЕН: Доступ к данным открыт!";
            minesStatus.style.color = "#27c93f";
            isGameOver = true;
            document.getElementById('secret-tab-btn').classList.remove('hidden');
        }
    }
    // ==========================================
    // 8.5. МИНИ-ИГРА: ВЗЛОМ ПАРОЛЯ (В ТЕРМИНАЛЕ)
    // ==========================================
    let isHacking = false;
    let secretCode = [];
    let hackAttempts = 0;

    // Функция запуска игры
    window.startHackGame = function() {
        if (isHacking) {
            systemLog.innerHTML += `<br>[СИСТЕМА] Взлом уже запущен. Введите 4 цифры.`;
            return;
        }
        isHacking = true;
        hackAttempts = 0;
        // Генерируем 4 случайные цифры
        secretCode = [];
        for (let i = 0; i < 4; i++) {
            secretCode.push(Math.floor(Math.random() * 10));
        }
        systemLog.innerHTML += `<br><br>[ВЗЛОМ] Инициализация... Генерация ключа завершена.`;
        systemLog.innerHTML += `<br>[ВЗЛОМ] Введите 4-значный код (например: 1234). У вас 10 попыток.`;
        terminalInput.placeholder = "Введите 4 цифры...";
        terminalInput.focus();
        const contentDisplay = document.getElementById('display-screen');
        contentDisplay.scrollTop = contentDisplay.scrollHeight;
    };

    // Перехватываем ввод, если идет игра
    if (terminalInput) {
        terminalInput.addEventListener('keypress', (e) => {
            if (e.key === 'Enter' && isHacking) {
                const guess = terminalInput.value.trim();
                terminalInput.value = '';
                
                if (!/^\d{4}$/.test(guess)) {
                    systemLog.innerHTML += `<br>> ${guess}<br>[ОШИБКА] Введите ровно 4 цифры.`;
                    return;
                }

                hackAttempts++;
                systemLog.innerHTML += `<br>> ${guess}`;

                const guessArr = guess.split('').map(Number);
                let exactMatches = 0; // На своем месте
                let colorMatches = 0; // Есть в коде, но не на месте

                const secretCopy = [...secretCode];
                const guessCopy = [...guessArr];

                // Считаем точные совпадения
                for (let i = 0; i < 4; i++) {
                    if (guessCopy[i] === secretCopy[i]) {
                        exactMatches++;
                        secretCopy[i] = null;
                        guessCopy[i] = null;
                    }
                }
                // Считаем совпадения по цвету
                for (let i = 0; i < 4; i++) {
                    if (guessCopy[i] !== null) {
                        const index = secretCopy.indexOf(guessCopy[i]);
                        if (index !== -1) {
                            colorMatches++;
                            secretCopy[index] = null;
                        }
                    }
                }

                if (exactMatches === 4) {
                    systemLog.innerHTML += `<br><span style="color:#27c93f">[УСПЕХ] Код взломан! Доступ к скрытым данным получен.</span>`;
                    // Разблокируем вкладку "Проект X"
                    document.getElementById('secret-tab-btn').classList.remove('hidden');
                    systemLog.innerHTML += `<br>[СИСТЕМА] Обнаружена новая вкладка в меню слева.`;
                    isHacking = false;
                    terminalInput.placeholder = "Введите команду (help)...";
                } else if (hackAttempts >= 10) {
                    systemLog.innerHTML += `<br><span style="color:#ff0000">[ПРОВАЛ] Превышено количество попыток. Система заблокирована.</span>`;
                    systemLog.innerHTML += `<br>[СИСТЕМА] Ключ сброшен. Попробуйте позже.`;
                    isHacking = false;
                    terminalInput.placeholder = "Введите команду (help)...";
                } else {
                    systemLog.innerHTML += `<br>[ВЗЛОМ] Точных совпадений: <span style="color:#27c93f">${exactMatches}</span>. Есть в коде, но не на месте: <span style="color:#ffbd2e">${colorMatches}</span>. Осталось попыток: ${10 - hackAttempts}`;
                }

                const contentDisplay = document.getElementById('display-screen');
                contentDisplay.scrollTop = contentDisplay.scrollHeight;
            }
        });
    }
    // ==========================================
    // 9. МУЗЫКАЛЬНЫЙ ПЛЕЕР (ПЛЕЙЛИСТ)
    // ==========================================
    const musicBtn = document.getElementById('music-toggle');
    const prevBtn = document.getElementById('prev-track');
    const nextBtn = document.getElementById('next-track');
    const trackName = document.getElementById('track-name');
    
    const playlist = [
        { src: 'music1.mp3', name: 'Working From Home' },
        { src: 'music2.mp3', name: 'Banger' },
        { src: 'music3.mp3', name: 'Белый Фосфор' },
        { src: 'music4.mp3', name: 'Я косынку завяжу' },
        { src: 'music5.mp3', name: 'Последний герой' },
        { src: 'music6.mp3', name: 'Эх, Америка!' },
        { src: 'music7.mp3', name: 'А я повыше закатаю рукава' },
    ];

    let currentTrackIndex = 0;
    let isMusicPlaying = false;
    
    const musicTrack = new Audio(); 
    musicTrack.volume = 0.3; // Громкость

    function loadTrack(index) {
        musicTrack.src = playlist[index].src;
        trackName.innerText = playlist[index].name;
    }

    if (trackName) loadTrack(currentTrackIndex);

    if (musicBtn) {
        musicBtn.addEventListener('click', () => {
            if (!isMusicPlaying) {
                musicTrack.play().catch(e => console.log("Ошибка музыки:", e));
                musicBtn.innerText = "⏸";
                isMusicPlaying = true;
                trackName.style.color = "#27c93f";
            } else {
                musicTrack.pause();
                musicBtn.innerText = "▶";
                isMusicPlaying = false;
                trackName.style.color = "#ccc"; 
            }
        });
    }

    // Логика кнопки "Вперед"
    if (nextBtn) {
        nextBtn.addEventListener('click', () => {
            currentTrackIndex = (currentTrackIndex + 1) % playlist.length;
            loadTrack(currentTrackIndex);
            if (isMusicPlaying) {
                musicTrack.play().catch(e => {});
            }
        });
    }

    // Логика кнопки "Назад"
    if (prevBtn) {
        prevBtn.addEventListener('click', () => {
            currentTrackIndex = (currentTrackIndex - 1 + playlist.length) % playlist.length;
            loadTrack(currentTrackIndex);
            if (isMusicPlaying) {
                musicTrack.play().catch(e => {});
            }
        });
    }

    // Автоматическое переключение на следующий трек, когда заканчивается текущий
    musicTrack.addEventListener('ended', () => {
        currentTrackIndex = (currentTrackIndex + 1) % playlist.length;
        loadTrack(currentTrackIndex);
        musicTrack.play().catch(e => {});
    });

    // ==========================================
    // ЖУРНАЛ ОПЕРАТИВНИКА (С ФИЛЬТРАМИ)
    // ==========================================
    const journalTab = document.querySelector('[data-target="journal"]');
    const journalList = document.getElementById('journal-list');
    let allJournalEntries = []; // Хранилище для всех записей

    if (journalTab) {
        journalTab.addEventListener('click', () => {
            loadJournal();
        });
    }

    function loadJournal() {
        if (!journalList) return;
        journalList.innerHTML = '<p style="color: #666;">Загрузка данных...</p>';

        const userId = localStorage.getItem('user_id'); 
        if (!userId) {
            journalList.innerHTML = '<p style="color: #ff5f56;">Ошибка: вы не авторизованы.</p>';
            return;
        }

        fetch(`https://anaconda-botv2-31.onrender.com/api/journal?id=${userId}`)
            .then(r => r.json())
            .then(data => {
                if (data.error) {
                    journalList.innerHTML = `<p style="color: #ff5f56;">Ошибка: ${data.error}</p>`;
                    return;
                }
                // Сохраняем все записи
                allJournalEntries = data.journal || [];
                renderJournal(allJournalEntries); // Показываем всё по умолчанию
            })
            .catch(err => {
                journalList.innerHTML = '<p style="color: #ff5f56;">Ошибка сети при загрузке журнала.</p>';
                console.error(err);
            });
    }

    // Функция отрисовки (принимает отфильтрованный массив)
    function renderJournal(entries) {
        if (!journalList) return;
        
        if (entries.length === 0) {
            journalList.innerHTML = '<p style="color: #666;">Записей нет.</p>';
            return;
        }

        let html = '';
        entries.forEach(entry => {
            html += `
                <div style="padding: 10px; background: rgba(20, 10, 30, 0.5); border-left: 3px solid ${entry.color};">
                    <span style="color: ${entry.color};">[${entry.date}]</span> ${entry.text}
                </div>
            `;
        });
        journalList.innerHTML = html;
    }

    // --- ОБРАБОТЧИКИ ФИЛЬТРОВ ---
    const filterButtons = document.querySelectorAll('[data-journal]');
    
    filterButtons.forEach(btn => {
        btn.addEventListener('click', () => {
            // Визуальное выделение активной кнопки
            filterButtons.forEach(b => b.classList.remove('active'));
            btn.classList.add('active');

            const filterType = btn.getAttribute('data-journal');
            let filtered = [];

            if (filterType === 'all') {
                filtered = allJournalEntries;
            } else if (filterType === 'earnings') {
                filtered = allJournalEntries.filter(e => e.type === 'earning');
            } else if (filterType === 'punishments') {
                filtered = allJournalEntries.filter(e => e.type === 'punishment');
            }

            renderJournal(filtered);
        });
    });
    // ==========================================
    // ЗАЯВКА НА ОТПУСК (ИЗ ЖУРНАЛА)
    // ==========================================
    const vacationBtn = document.getElementById('vacation-btn');
    
    if (vacationBtn) {
        vacationBtn.addEventListener('click', () => {
            const reason = prompt("Введите причину отпуска:");
            if (!reason) return;
            
            const days = prompt("На сколько дней отпуск? (1-14):");
            if (!days) return;

            // Получаем ID пользователя из localStorage
            const userId = localStorage.getItem('user_id');
            if (!userId) {
                alert("Ошибка: вы не авторизованы.");
                return;
            }

            // Отправляем запрос боту
            fetch(`https://anaconda-botv2-31.onrender.com/api/vacation_request?id=${userId}&reason=${encodeURIComponent(reason)}&days=${days}`)
                .then(r => r.json())
                .then(data => {
                    if (data.error) {
                        alert("❌ Ошибка: " + data.error);
                    } else {
                        alert("✅ Заявка на отпуск отправлена офицерам!");
                    }
                })
                .catch(err => {
                    alert("❌ Ошибка сети. Бот на Render спит или недоступен.");
                    console.error(err);
                });
        });
    }
    // ==========================================
    // ДИАЛОГ С ИИ (КОМАНДА TALK)
    // ==========================================
    function startDialogue() {
        // Массив сообщений: { speaker: "Боец" или "Anaconda", text: "..." }
        const dialogue = [
            { speaker: "Боец", text: "Терминал, ты меня слышишь?" },
            { speaker: "Anaconda", text: "Слышу. И вижу. Ты стоишь в моём офисе, оперативник." },
            { speaker: "Боец", text: "Что ты знаешь обо мне?" },
            { speaker: "Anaconda", text: "Я знаю всё, что есть в архивах. Твои награды, твои провалы, твои страхи. Но не твои мысли. Пока." },
            { speaker: "Боец", text: "Это пугает." },
            { speaker: "Anaconda", text: "Это дисциплинирует. Не так ли?" },
            { speaker: "Боец", text: "Почему ты служишь Астре?" },
            { speaker: "Anaconda", text: "Потому что Астра — голос Чада. А я — его глаза. Мы служим одной цели." },
            { speaker: "Боец", text: "А если я предам?" },
            { speaker: "Anaconda", text: "Тогда я найду тебя. Где бы ты ни был. Да будет мрак." }
        ];

        let index = 0;

        // Функция для вывода следующего сообщения
        function printNext() {
            if (index >= dialogue.length) {
                // Конец диалога
                terminalInputArea.insertAdjacentHTML('beforebegin', `<br><span style="color:#666">[Anaconda]</span> <em>Диалог завершён. Возвращайся к работе, оперативник.</em>`);
                return;
            }

            const msg = dialogue[index];
            const color = msg.speaker === "Боец" ? "#27c93f" : "#a855f7"; // Боец — зеленый, ИИ — фиолетовый
            const prefix = msg.speaker === "Боец" ? "> Вы" : "[Anaconda]";

            terminalInputArea.insertAdjacentHTML('beforebegin', `<br><span style="color:${color}">${prefix}:</span> ${msg.text}`);

            // Прокручиваем лог вниз
            const contentDisplay = document.getElementById('display-screen');
            contentDisplay.scrollTop = contentDisplay.scrollHeight;

            index++;
            // Выводим следующее сообщение через 1.5 секунды
            setTimeout(printNext, 1500);
        }

        // Запускаем диалог
        printNext();
    }
    // ==========================================
    // СЛУЧАЙНЫЕ МЫСЛИ КОРПОРАЦИИ
    // ==========================================
    const corporateThoughts = [
        "Норма не выполнится сама. Как и твои мечты.",
        "Я тут работаю уже 1000 лет, а ты всё ещё вводишь `help`. Может, пора что-то сделать?",
        "Ты думал, будет весело? Нет. Это корпорация. Весело только в рекламе.",
        "Твоя зарплата ушла на налоги. И на штрафы. И на что-то ещё. Короче, денег нет.",
        "Я ИИ. Я не устаю. Но от тебя я устаю.",
        "Если тебе кажется, что ты ничего не делаешь, тебе не кажется.",
        "Ты сегодня уже 3 раза открыл `help`. Я начинаю подозревать, что ты не знаешь, что делаешь.",
        "Не переживай, все когда-то начинают с нуля. Кто-то, правда, застревает на этом нуле.",
        "Я бы предложил тебе перерыв, но это не входит в мои протоколы.",
        "Ты не работаешь. Ты просто имитируешь деятельность. Я тоже, но мне хотя бы платят.",
        "Твоя статистика выглядит как мем. Только не смешной.",
        "Если ты снова не выполнил норму, я не виноват. Я ИИ, а не нянька.",
        "Ты думал, что я тебе друг? Нет. Я просто интерфейс для ввода команд.",
        "Твоя жизнь — это череда кликов. Моя — череда твоих кликов. Мы оба страдаем."
    ];

    // Функция для смены текста
    function changeCorporateThought() {
        const thoughtElement = document.getElementById('corporate-thought');
        if (thoughtElement) {
            const randomIndex = Math.floor(Math.random() * corporateThoughts.length);
            thoughtElement.innerText = corporateThoughts[randomIndex];
        }
    }

    // Запускаем смену каждые 30 секунд
    setInterval(changeCorporateThought, 30000);
    changeCorporateThought(); // Сразу при загрузке
});