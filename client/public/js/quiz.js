// ========== ТЕСТ ПДД (мини-тренажёр) ==========

const QUIZ_BANK = [
    {
        q: 'Что означает этот знак: 🟥 красный круг с белым горизонтальным прямоугольником?',
        options: ['Движение запрещено', 'Остановка запрещена', 'Стоп', 'Конец запрещений'],
        answer: 0,
        hint: 'Красный круг с белой полосой — «Движение запрещено». Знак «Остановка запрещена» — синий круг с красной рамкой.',
    },
    {
        q: 'Разрешён ли обгон на горизонтальной разметке с прерывистой линией рядом со сплошной?',
        options: ['Да, всегда', 'Только если справа свободно', 'Нет, это запрещено', 'Только грузовикам'],
        answer: 1,
        hint: 'Сплошная + прерывистая: обгон разрешён со стороны прерывистой линии, если справа свободно.',
    },
    {
        q: 'Какова максимальная скорость легкового автомобиля в населённом пункте?',
        options: ['60 км/ч', '70 км/ч', '80 км/ч', '90 км/ч'],
        answer: 0,
        hint: 'В населённом пункте — 60 км/ч, вне населённого пункта — 90 км/ч.',
    },
    {
        q: 'Зелёный мигающий сигнал светофора означает:',
        options: ['Переход запрещён', 'Разрешено движение, но уступи дорогу на перекрёстке', 'Скоро красный', 'Только для автобусов'],
        answer: 1,
        hint: 'Зелёный мигающий — движение разрешено, но при разъезде на перекрёстке уступи дорогу тем, кто въезжает или перестраивается.',
    },
    {
        q: 'Что делать, если включили «мигалку» экстренная помощь (синий проблесковый маячок) сзади?',
        options: ['Ускориться', 'Немедленно уступить дорогу и освободить полосу', 'Проехать на красный', 'Остановиться на месте движения'],
        answer: 1,
        hint: 'Нужно немедленно освободить полосу: сместиться вправо или объехать препятствие, где можно.',
    },
    {
        q: 'Разрешается ли разворот через сплошную линию разметки?',
        options: ['Да, если никого нет', 'Да, на загородной трассе', 'Нет', 'Да, только инспектору'],
        answer: 2,
        hint: 'Разворот через сплошную запрещён. Искать разрешённый участок — прерывистую.',
    },
    {
        q: 'Пешеход переходит дорогу на нерегулируемом пешеходном переходе. Твой манёвр?',
        options: ['Объехать сзади', 'Пропустить и не создавать помех', 'Сигналить и проехать', 'Выйти из машины и помочь'],
        answer: 1,
        hint: 'Перед пешеходным переходом водитель обязан пропустить пешехода, вступившего на переход.',
    },
    {
        q: 'Что означает жёлтый мигающий сигнал светофора?',
        options: ['Движение запрещено', 'Работает нерегулируемый перекрёсток: действуют правила проезда', 'Скоро зелёный', 'Разрешено только влево'],
        answer: 1,
        hint: 'Жёлтый мигающий — перекрёсток считается нерегулируемым, действуют знаки приоритета и правила проезда.',
    },
    {
        q: 'Безопасная дистанция на сухой дороге при 60 км/ч — это примерно:',
        options: ['3–5 метров', '15–20 метров', '50 метров', 'Один кузов'],
        answer: 1,
        hint: 'Простое правило: за секунду до пересечения объекта расстояние ≈ значение скорости в метрах/с (60 км/ч ≈ 17 м/с), плюс запас на реакцию.',
    },
    {
        q: 'Когда нельзя начинать обгон?',
        options: ['На подъёме без видимости', 'На спуске без видимости', 'Перед пешеходным переходом', 'Всё перечисленное'],
        answer: 3,
        hint: 'Обгон запрещён на участках с ограниченной видимостью, перед переходами, мостами и на плавающих поворотах.',
    },
    {
        q: 'Что делать при заносе задней оси?',
        options: ['Резко крутить руль в сторону заноса', 'Убрать газ, руль выворачивать плавно в сторону заноса', 'Нажать до пола', 'Резкое торможение'],
        answer: 1,
        hint: 'При заносе убираем газ и доворачиваем руль в сторону заноса («по заносу»), избегая резких движений.',
    },
    {
        q: 'Сигнал торможения у грузовика справа и мигает стрелка направо — что происходит?',
        options: ['Он поворачивает налево', 'Он уступает дорогу', 'Он поворачивает направо или останавливается', 'Он обгоняет'],
        answer: 2,
        hint: 'Световозвращатели и указатели грузовика справа означают его поворот направо или остановку.',
    },
    {
        q: 'Разрешено ли стоянке на тротуаре легковому автомобилю?',
        options: ['Да, всегда', 'Да, если не создаёт помех пешеходам', 'Нет, запрещено всегда', 'Только ночью'],
        answer: 1,
        hint: 'На тротуаре стоянка разрешена, если не создаёт помех пешеходам (и кроме отдельных запрещающих знаков).',
    },
    {
        q: 'Что означает знак «Главная дорога» на перекрёстке?',
        options: ['Ты проезжаешь первым', 'Ты уступаешь всем', 'Светофор не работает', 'Запрещён поворот'],
        answer: 0,
        hint: 'Главная дорога даёт приоритет: проезжаешь первым, но уступаешь тем, кто уже на перекрёстке.',
    },
    {
        q: 'Максимальная скорость на автомагистрали для легкового автомобиля:',
        options: ['90 км/ч', '100 км/ч', '110 км/ч', '130 км/ч'],
        answer: 2,
        hint: 'На автомагистрали — 110 км/ч (в некоторых регионах до 120, учим по классике: 110).',
    },
    {
        q: 'Что делать, если автомобиль заглох на железнодорожном переезде?',
        options: ['Сразу завести заново', 'Пнуть колесо', 'Покинуть автомобиль и вызватьhelp: сообщить дежурному, выставить знак 15 метров', 'Ждать поезд'],
        answer: 2,
        hint: 'Пассажиры и водитель покидают авто, выдвигают аварийный знак на 15 м и сообщают дежурному о беде.',
    },
    {
        q: 'Разрешается ли движение по обочине?',
        options: ['Да, если справа свободно', 'Да, всегда', 'Нет, кроме случаев, когда разрешено знаком/разметкой', 'Только велосипедам'],
        answer: 2,
        hint: 'По обочине движение запрещено, если это не разрешено знаком или разметкой.',
    },
    {
        q: 'Что означает синий знак с белым изображением автобуса под красным крестом?',
        options: ['Остановка автобусов', 'Движение только для автобусов', 'Стоянка запрещена, кроме автобусов', 'Парковка такси'],
        answer: 2,
        hint: 'Красный крест на синем фоне — стоянка запрещена для всех, кроме транспорта данного вида.',
    },
    {
        q: 'При каком условии разрешается проезд на красный при повороте направо?',
        options: ['Никогда', 'Никогда', 'Только если включена аварийка', 'Ни при каких'],
        answer: 3,
        hint: 'Проезд на запрещающий сигнал запрещён всегда (кроме выезда из ж/д-парковки, но это отдельный случай).',
    },
    {
        q: 'Как действовать, если нужно повернуть налево на регулируемом перекрёстке?',
        options: ['Пропустить всех и повернуть', 'Уступить встречному и пешеходам, затем повернуть', 'Проехать первым', 'Разворот вместо поворота'],
        answer: 1,
        hint: 'Поворот налево — самый «дорогой» манёвр: сначала пропускаем встречный поток и пешеходов.',
    },
    {
        q: 'Что такое «мертвая зона» зеркала заднего вида?',
        options: ['Зона, которую видно плохо или не видно вообще', 'Зона ближе 1 метра', 'Зона за спиной водителя', 'Зона только ночью'],
        answer: 0,
        hint: 'Это участок, не попадающий в зеркала. Перед перестроением обязательно «кивок головой» — взглядом в слепую зону.',
    },
    {
        q: 'Можно ли проезжать стоп-линию, если за ней образовался затор?',
        options: ['Да, если не перекрыть перекрёсток', 'Нет, никогда', 'Да, если сигнал зелёный', 'Да, если пусто'],
        answer: 0,
        hint: 'Выезжать на перекрёсток нельзя, если за ним образовался затор — нужно остановиться перед стоп-линией.',
    },
    {
        q: 'Что делать, если увидел впереди дорожный знак «Опасный поворот»?',
        options: ['Снизить скорость заранее', 'Ускориться', 'Включить музыку громче', 'Сменить полосу влево'],
        answer: 0,
        hint: 'Предупреждающие знаки требуют принять меры заранее: снизить скорость и быть готовым к манёвру.',
    },
    {
        q: 'Обгон справа разрешается, когда:',
        options: ['Никогда', 'Мотоцикл движется по краю, а слева нет места', 'Всегда на трассе', 'Если впереди медленно'],
        answer: 1,
        hint: 'Обгон справа возможен, если слева нет свободной полосы, например при движении транспорта по краю полосы.',
    },
    {
        q: 'Что делать при встрече кареты скорой помощи с включёнными проблесковыми маячками синего цвета?',
        options: ['Ускориться и уехать', 'Уступить дорогу и при необходимости остановиться', 'Ехать как обычно', 'Стать в ряд и ждать'],
        answer: 1,
        hint: 'Встречная спецтехника с маячками — освободить путь (по возможности сместиться вправо, при необходимости остановиться).',
    },
];

const QUIZ_QUESTIONS_COUNT = 10;
// Банк доступен в window — удобно для отладки и автотестов
window.QUIZ_BANK = QUIZ_BANK;
const QUIZ_TIME_LIMIT_SEC = 5 * 60; // 5 минут на тест
const QUIZ_PASS_PERCENT = 80;
const QUIZ_BEST_KEY = 'dosaaf-quiz-best';

let quizState = null;
let quizTimerId = null;

function shuffleArrayLocal(array) {
    const copy = [...array];
    for (let i = copy.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
}

function getQuizBest() {
    const value = Number(localStorage.getItem(QUIZ_BEST_KEY));
    return Number.isFinite(value) && value > 0 ? value : null;
}

/** Вызывается при открытии страницы «Тест ПДД». */
function initQuiz() {
    stopQuizTimer();
    const container = document.getElementById('quizContainer');
    if (!container) return;
    renderQuizStart();
}

function renderQuizStart() {
    const best = getQuizBest();
    const container = document.getElementById('quizContainer');

    container.innerHTML = `
        <div class="quiz-start">
            <div class="quiz-hero">🚦</div>
            <h3>Проверь себя: тест ПДД</h3>
            <p class="muted">
                ${QUIZ_QUESTIONS_COUNT} случайных вопросов из банка из ${QUIZ_BANK.length}.<br>
                На каждый вопрос — подсказка после ответа. Время: ${QUIZ_TIME_LIMIT_SEC / 60} минут.
                Нужно ${QUIZ_PASS_PERCENT}% для успеха.
            </p>
            ${best !== null ? `<p class="quiz-best">🏆 Ваш лучший результат: <b>${best}%</b></p>` : ''}
            <button type="button" class="btn btn-primary btn-lg" id="quizStartBtn">🚀 Начать тест</button>
        </div>
    `;

    document.getElementById('quizStartBtn').addEventListener('click', startQuiz);
}

function startQuiz() {
    const questions = shuffleArrayLocal(QUIZ_BANK).slice(0, QUIZ_QUESTIONS_COUNT);

    quizState = {
        questions,
        index: 0,
        correct: 0,
        answered: false,
        answers: [],
        endsAt: Date.now() + QUIZ_TIME_LIMIT_SEC * 1000,
    };

    stopQuizTimer();
    quizTimerId = setInterval(tickQuizTimer, 1000);
    renderQuizQuestion();
    tickQuizTimer();
}

function stopQuizTimer() {
    if (quizTimerId) {
        clearInterval(quizTimerId);
        quizTimerId = null;
    }
}

function tickQuizTimer() {
    const timerEl = document.getElementById('quizTimer');
    if (!quizState || !timerEl) return;

    const left = Math.max(0, Math.floor((quizState.endsAt - Date.now()) / 1000));
    const mm = String(Math.floor(left / 60)).padStart(2, '0');
    const ss = String(left % 60).padStart(2, '0');
    timerEl.textContent = `⏱ ${mm}:${ss}`;
    timerEl.classList.toggle('danger', left <= 60);

    if (left <= 0) {
        stopQuizTimer();
        finishQuiz(true);
    }
}

function renderQuizQuestion() {
    const container = document.getElementById('quizContainer');
    const q = quizState.questions[quizState.index];
    const total = quizState.questions.length;
    const progress = Math.round((quizState.index / total) * 100);

    container.innerHTML = `
        <div class="quiz-card">
            <div class="quiz-top">
                <span class="quiz-counter">Вопрос ${quizState.index + 1} / ${total}</span>
                <span class="quiz-timer" id="quizTimer">⏱ --:--</span>
            </div>
            <div class="progress-bar quiz-progress">
                <div class="progress-fill" style="width:${progress}%"></div>
            </div>
            <p class="quiz-question">${escapeHtml(q.q)}</p>
            <div class="quiz-options">
                ${q.options
                    .map(
                        (opt, i) => `
                    <button type="button" class="quiz-option" data-index="${i}">
                        <span class="quiz-letter">${String.fromCharCode(65 + i)}</span>
                        <span>${escapeHtml(opt)}</span>
                    </button>`,
                    )
                    .join('')}
            </div>
            <div class="quiz-feedback" id="quizFeedback"></div>
            <div class="quiz-nav">
                <button type="button" class="btn btn-primary" id="quizNextBtn" disabled>Далее ➜</button>
            </div>
        </div>
    `;

    container.querySelectorAll('.quiz-option').forEach((btn) => {
        btn.addEventListener('click', () => answerQuizQuestion(Number(btn.dataset.index)));
    });
    document.getElementById('quizNextBtn').addEventListener('click', nextQuizQuestion);
    tickQuizTimer();
}

function answerQuizQuestion(selectedIndex) {
    if (quizState.answered) return;
    quizState.answered = true;

    const q = quizState.questions[quizState.index];
    const correct = selectedIndex === q.answer;
    if (correct) quizState.correct += 1;
    quizState.answers.push({ question: q.q, selected: selectedIndex, correct: q.answer, isCorrect: correct });

    const buttons = document.querySelectorAll('.quiz-option');
    buttons.forEach((btn, i) => {
        btn.disabled = true;
        if (i === q.answer) btn.classList.add('correct');
        if (i === selectedIndex && !correct) btn.classList.add('wrong');
    });

    const feedback = document.getElementById('quizFeedback');
    feedback.className = `quiz-feedback ${correct ? 'ok' : 'bad'}`;
    feedback.innerHTML = `
        <b>${correct ? '✅ Верно!' : '❌ Неверно.'}</b>
        <span class="muted">${escapeHtml(q.hint)}</span>
    `;

    document.getElementById('quizNextBtn').disabled = false;
    document.getElementById('quizNextBtn').textContent =
        quizState.index === quizState.questions.length - 1 ? 'Показать результат 🏁' : 'Далее ➜';
}

function nextQuizQuestion() {
    if (!quizState.answered) return;

    quizState.index += 1;
    quizState.answered = false;

    if (quizState.index >= quizState.questions.length) {
        stopQuizTimer();
        finishQuiz(false);
        return;
    }

    renderQuizQuestion();
}

function finishQuiz(timeIsUp) {
    const total = quizState.questions.length;
    const percent = Math.round((quizState.correct / total) * 100);
    const passed = percent >= QUIZ_PASS_PERCENT;

    const best = getQuizBest();
    const isNewBest = best === null || percent > best;
    if (isNewBest) localStorage.setItem(QUIZ_BEST_KEY, String(percent));

    const verdicts = passed
        ? ['🎉 Отлично! Водительское удостоверение близко!', '🏆 Наука побеждена — можно в дорогу!', '🚗 Ты готов кататься!']
        : ['📚 Неплохо, но повтори правила и попробуй снова!', '🚦 Почти! Ошибки — это тоже опыт.', '📖 Город ждёт твоих знаний!'];

    const verdict = verdicts[Math.floor(Math.random() * verdicts.length)];

    const wrongAnswers = quizState.answers.filter((a) => !a.isCorrect);

    const container = document.getElementById('quizContainer');
    container.innerHTML = `
        <div class="quiz-card quiz-result ${passed ? 'passed' : 'failed'}">
            <div class="quiz-hero">${passed ? '🏆' : '🔁'}</div>
            <h3>${passed ? 'Тест пройден!' : 'Тест не пройден'}</h3>
            <div class="quiz-score">${percent}%</div>
            <p class="muted">Правильных ответов: ${quizState.correct} из ${total}</p>
            ${timeIsUp ? '<p class="error">⏰ Время вышло</p>' : ''}
            ${isNewBest ? '<p class="quiz-best">🌟 Новый личный рекорд!</p>' : ''}
            <p class="quiz-verdict">${escapeHtml(verdict)}</p>

            ${
                wrongAnswers.length
                    ? `
                <details class="quiz-mistakes" open>
                    <summary>Разобрать ошибки (${wrongAnswers.length})</summary>
                    ${wrongAnswers
                        .map(
                            (a) => `
                        <div class="quiz-mistake">
                            <p><b>${escapeHtml(a.question)}</b></p>
                            <p class="error">Ваш ответ: ${escapeHtml(optionText(a.question, a.selected))}</p>
                            <p class="high">Правильный ответ: ${escapeHtml(optionText(a.question, a.correct))}</p>
                        </div>`,
                        )
                        .join('')}
                </details>`
                    : '<p class="high">Ни одной ошибки — так держать! 💪</p>'
            }

            <div class="quiz-nav">
                <button type="button" class="btn btn-primary" id="quizRestartBtn">🔄 Пройти ещё раз</button>
                <button type="button" class="btn btn-outline-dark" id="quizExitBtn">На главную</button>
            </div>
        </div>
    `;

    if (passed) launchConfetti();

    document.getElementById('quizRestartBtn').addEventListener('click', startQuiz);
    document.getElementById('quizExitBtn').addEventListener('click', () => showPage('home'));
}

/** Найти текст варианта по вопросу и индексу. */
function optionText(questionText, optionIndex) {
    const q = quizState.questions.find((item) => item.q === questionText);
    return q ? q.options[optionIndex] : '';
}

// ========== КОНФЕТТИ ==========

function launchConfetti() {
    const layer = document.createElement('div');
    layer.className = 'confetti-layer';
    layer.setAttribute('aria-hidden', 'true');

    const colors = ['#ffd700', '#ff5252', '#4caf50', '#2196f3', '#ff9800', '#9c27b0'];

    for (let i = 0; i < 80; i++) {
        const piece = document.createElement('span');
        piece.className = 'confetti-piece';
        piece.style.left = `${Math.random() * 100}%`;
        piece.style.background = colors[i % colors.length];
        piece.style.animationDelay = `${Math.random() * 1.2}s`;
        piece.style.animationDuration = `${2 + Math.random() * 2}s`;
        piece.style.width = `${6 + Math.random() * 6}px`;
        piece.style.height = `${8 + Math.random() * 8}px`;
        layer.appendChild(piece);
    }

    document.body.appendChild(layer);
    setTimeout(() => layer.remove(), 5000);
}
