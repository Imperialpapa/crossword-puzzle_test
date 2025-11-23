document.addEventListener('DOMContentLoaded', () => {
    // --- 게임 상태 관리 ---
    const gameState = {
        gridSize: 15,
        language: 'en',
        difficulty: 5, // 1~10
        placedWords: [],
        grid: [],
        solvedWords: [],
        score: 0,
        time: 0,
        timerId: null,
        isPaused: false,
        currentClue: null,
    };

    // --- DOM 요소 ---
    const settingsContainer = document.getElementById('settings-container');
    const mainContent = document.getElementById('main-content');
    const gridElement = document.getElementById('puzzle-grid');
    const acrossList = document.getElementById('across-list');
    const downList = document.getElementById('down-list');
    const timerElement = document.getElementById('timer');
    const scoreElement = document.getElementById('score');
    const controlPanel = document.getElementById('control-panel');
    const clueNumberSelect = document.getElementById('clue-number-select');
    const directionSelect = document.getElementById('direction-select');
    const wordInput = document.getElementById('word-input');
    const submitBtn = document.getElementById('submit-btn');
    const pauseBtn = document.getElementById('pause-btn');
    const modalOverlay = document.getElementById('modal-overlay');
    const modalTitle = document.getElementById('modal-title');
    const modalMessage = document.getElementById('modal-message');
    const highscoreInputWrapper = document.getElementById('highscore-input-wrapper');
    const playerNameInput = document.getElementById('player-name');
    const saveScoreBtn = document.getElementById('save-score-btn');
    const restartBtn = document.getElementById('restart-btn');

    // --- 초기화 ---
    function init() {
        renderSettings();
        setupEventListeners();
    }

    function setupEventListeners() {
        restartBtn.addEventListener('click', resetAndShowSettings);
        submitBtn.addEventListener('click', handleSubmit);
        wordInput.addEventListener('keyup', (e) => {
            if (e.key === 'Enter') handleSubmit();
        });
        pauseBtn.addEventListener('click', togglePause);
        saveScoreBtn.addEventListener('click', saveHighScore);

        clueNumberSelect.addEventListener('change', handleClueSelection);
        directionSelect.addEventListener('change', handleClueSelection);
        acrossList.addEventListener('click', handleHintListClick);
        downList.addEventListener('click', handleHintListClick);
    }

    function resetAndShowSettings() {
        modalOverlay.classList.add('hidden');
        mainContent.classList.add('hidden');
        controlPanel.classList.add('hidden');
        settingsContainer.classList.remove('hidden');
        
        if (gameState.timerId) clearInterval(gameState.timerId);
        Object.assign(gameState, {
            placedWords: [], grid: [], solvedWords: [], score: 0, time: 0,
            timerId: null, isPaused: false, currentClue: null,
        });
        highscoreInputWrapper.classList.add('hidden');
    }

    // --- 1. 설정 화면 ---
    function renderSettings() {
        settingsContainer.innerHTML = `
            <div class="setting-item">
                <label for="grid-size-select">퍼즐 크기 (N x N):</label>
                <select id="grid-size-select">
                    ${[...Array(21).keys()].map(i => `<option value="${i + 10}" ${i + 10 === 15 ? 'selected' : ''}>${i + 10}</option>`).join('')}
                </select>
            </div>
            <div class="setting-item">
                <label for="lang-select">언어:</label>
                <select id="lang-select">
                    <option value="en" selected>English</option>
                    <option value="ko">한국어</option>
                </select>
            </div>
            <div class="setting-item">
                <label for="difficulty-slider">난이도 (1-10): <span id="difficulty-value">5</span></label>
                <input type="range" id="difficulty-slider" min="1" max="10" value="5">
            </div>
            <button id="start-btn">게임 시작</button>
        `;

        const startBtn = document.getElementById('start-btn');
        startBtn.addEventListener('click', startGame);

        const difficultySlider = document.getElementById('difficulty-slider');
        const difficultyValue = document.getElementById('difficulty-value');
        difficultySlider.addEventListener('input', () => difficultyValue.textContent = difficultySlider.value);
    }

    // --- 2. 게임 시작 ---
    function startGame() {
        gameState.gridSize = parseInt(document.getElementById('grid-size-select').value);
        gameState.language = document.getElementById('lang-select').value;
        gameState.difficulty = parseInt(document.getElementById('difficulty-slider').value);
        gameState.time = gameState.gridSize * 60;

        settingsContainer.classList.add('hidden');
        mainContent.classList.remove('hidden');
        controlPanel.classList.remove('hidden');
        
        generatePuzzle();
        renderGrid();
        renderClues();
        updateInputOptions();
        startTimer();
    }

    // --- 3. 퍼즐 생성 (핵심 로직) ---
    function generatePuzzle() {
        const maxWords = Math.floor(gameState.gridSize * (1 + gameState.difficulty / 10));
        let availableWords = [...wordDatabase[gameState.language]]
            .sort((a, b) => b.word.length - a.word.length);

        gameState.grid = Array(gameState.gridSize).fill(0).map(() => Array(gameState.gridSize).fill(null));
        gameState.placedWords = [];

        // 첫 단어 배치 (가장 긴 단어)
        const firstWord = availableWords.shift();
        const direction = Math.random() < 0.5 ? 'across' : 'down';
        const row = direction === 'across' ? Math.floor(gameState.gridSize / 2) : Math.floor((gameState.gridSize - firstWord.word.length) / 2);
        const col = direction === 'down' ? Math.floor(gameState.gridSize / 2) : Math.floor((gameState.gridSize - firstWord.word.length) / 2);
        
        placeWord(firstWord, row, col, direction);

        // 교차 단어 배치
        let attempts = 0;
        while (gameState.placedWords.length < maxWords && availableWords.length > 0 && attempts < 2000) {
            const wordToPlace = availableWords.shift();
            let bestFit = null;

            for (const placed of gameState.placedWords) {
                for (let i = 0; i < placed.word.length; i++) {
                    for (let j = 0; j < wordToPlace.word.length; j++) {
                        if (placed.word[i] === wordToPlace.word[j]) {
                            const newDirection = placed.direction === 'across' ? 'down' : 'across';
                            const newRow = newDirection === 'down' ? placed.row - j : placed.row + i;
                            const newCol = newDirection === 'across' ? placed.col - j : placed.col + i;

                            if (canPlaceWord(wordToPlace.word, newRow, newCol, newDirection)) {
                                bestFit = { word: wordToPlace, row: newRow, col: newCol, dir: newDirection };
                                break;
                            }
                        }
                    }
                    if (bestFit) break;
                }
                if (bestFit) break;
            }

            if (bestFit) {
                placeWord(bestFit.word, bestFit.row, bestFit.col, bestFit.dir);
            } else {
                availableWords.push(wordToPlace); // 못찾으면 다시 목록에 넣음
            }
            attempts++;
        }
        numberClues();
    }

    function canPlaceWord(word, row, col, direction) {
        for (let i = 0; i < word.length; i++) {
            const r = row + (direction === 'down' ? i : 0);
            const c = col + (direction === 'across' ? i : 0);

            if (r < 0 || r >= gameState.gridSize || c < 0 || c >= gameState.gridSize) return false;

            const cell = gameState.grid[r][c];
            const char = word[i];

            if (cell && cell.char !== char) return false; // 충돌
            
            // 인접 단어 방지
            const prevR = r + (direction === 'across' ? 0 : -1);
            const prevC = c + (direction === 'down' ? 0 : -1);
            const nextR = r + (direction === 'across' ? 0 : 1);
            const nextC = c + (direction === 'down' ? 1 : 0);

            if (i === 0 && (gameState.grid[prevR]?.[prevC])) return false;
            if (i === word.length - 1 && (gameState.grid[nextR]?.[nextC])) return false;

            const side1R = r + (direction === 'across' ? -1 : 0);
            const side1C = c + (direction === 'down' ? -1 : 0);
            const side2R = r + (direction === 'across' ? 1 : 0);
            const side2C = c + (direction === 'down' ? 1 : 0);

            if (gameState.grid[side1R]?.[side1C] && (!cell || cell.char !== char)) return false;
            if (gameState.grid[side2R]?.[side2C] && (!cell || cell.char !== char)) return false;
        }
        return true;
    }

    function placeWord(wordObj, row, col, direction) {
        for (let i = 0; i < wordObj.word.length; i++) {
            const r = row + (direction === 'down' ? i : 0);
            const c = col + (direction === 'across' ? i : 0);
            if (!gameState.grid[r][c]) {
                gameState.grid[r][c] = { char: wordObj.word[i], isSolved: false };
            }
        }
        gameState.placedWords.push({
            ...wordObj, row, col, direction,
            clue: wordObj.clues[Math.floor(Math.random() * wordObj.clues.length)]
        });
    }

    function numberClues() {
        gameState.placedWords.sort((a, b) => a.row - b.row || a.col - b.col);
        let clueNumber = 1;
        const starts = {};
        for (const word of gameState.placedWords) {
            const key = `${word.row},${word.col}`;
            if (!starts[key]) {
                starts[key] = clueNumber++;
            }
            word.number = starts[key];
        }
    }

    // --- 4. 렌더링 ---
    function renderGrid() {
        gridElement.innerHTML = '';
        const clueStarts = {};
        gameState.placedWords.forEach(w => clueStarts[`${w.row},${w.col}`] = w.number);

        for (let i = 0; i < gameState.gridSize; i++) {
            const rowEl = document.createElement('tr');
            for (let j = 0; j < gameState.gridSize; j++) {
                const cellEl = document.createElement('td');
                const cellData = gameState.grid[i][j];

                if (cellData) {
                    cellEl.dataset.row = i; cellEl.dataset.col = j;
                    const charSpan = document.createElement('span');
                    charSpan.classList.add('char');
                    cellEl.appendChild(charSpan);

                    const clueNum = clueStarts[`${i},${j}`];
                    if (clueNum) {
                        const numSpan = document.createElement('span');
                        numSpan.classList.add('clue-number');
                        numSpan.textContent = clueNum;
                        cellEl.appendChild(numSpan);
                    }
                } else {
                    cellEl.classList.add('empty');
                }
                rowEl.appendChild(cellEl);
            }
            gridElement.appendChild(rowEl);
        }
    }

    function renderClues() {
        acrossList.innerHTML = '';
        downList.innerHTML = '';
        const clues = { across: [], down: [] };
        gameState.placedWords.forEach(w => clues[w.direction].push(w));
        
        const sortFn = (a, b) => a.number - b.number;
        clues.across.sort(sortFn).forEach(c => acrossList.appendChild(createClueElement(c)));
        clues.down.sort(sortFn).forEach(c => downList.appendChild(createClueElement(c)));
    }

    function createClueElement(clue) {
        const li = document.createElement('li');
        li.textContent = `${clue.number}. ${clue.clue}`;
        li.dataset.number = clue.number;
        li.dataset.direction = clue.direction;
        return li;
    }

    function updateInputOptions() {
        const unsolved = gameState.placedWords.filter(w => !gameState.solvedWords.find(s => s.word === w.word && s.direction === w.direction));
        const numbers = [...new Set(unsolved.map(c => c.number))].sort((a, b) => a - b);
        clueNumberSelect.innerHTML = numbers.map(n => `<option value="${n}">${n}</option>`).join('');
        handleClueSelection();
    }

    // --- 5. 게임플레이 로직 ---
    function handleSubmit() {
        const number = clueNumberSelect.value;
        const direction = directionSelect.value;
        const answer = wordInput.value.toUpperCase();

        if (!number || !direction || !answer) return;

        const clue = gameState.placedWords.find(w => w.number == number && w.direction === direction);

        if (clue && clue.word.toUpperCase() === answer) {
            gameState.solvedWords.push(clue);
            gameState.score += 100;
            scoreElement.textContent = gameState.score;
            wordInput.value = '';

            // 그리드에 정답 표시
            for (let i = 0; i < clue.word.length; i++) {
                const r = clue.row + (clue.direction === 'down' ? i : 0);
                const c = clue.col + (clue.direction === 'across' ? i : 0);
                const cell = gridElement.rows[r].cells[c];
                cell.querySelector('.char').textContent = clue.word[i];
                cell.classList.add('correct');
            }

            // 힌트 목록 업데이트
            document.querySelector(`li[data-number='${clue.number}'][data-direction='${clue.direction}']`).classList.add('solved');
            
            updateInputOptions();

            if (gameState.solvedWords.length === gameState.placedWords.length) {
                endGame(true);
            }
        } else {
            wordInput.style.animation = 'shake 0.5s';
            setTimeout(() => wordInput.style.animation = '', 500);
        }
    }

    function handleClueSelection() {
        const number = clueNumberSelect.value;
        const direction = directionSelect.value;
        const clue = gameState.placedWords.find(w => w.number == number && w.direction === direction);
        
        if (clue) {
            gameState.currentClue = clue;
            highlightClue();
        }
        updateDirectionOptions();
    }
    
    function updateDirectionOptions() {
        const number = clueNumberSelect.value;
        const unsolved = gameState.placedWords.filter(w => !gameState.solvedWords.find(s => s.word === w.word && s.direction === w.direction) && w.number == number);
        
        directionSelect.querySelectorAll('option').forEach(opt => {
            opt.disabled = !unsolved.some(c => c.direction === opt.value);
        });

        if (directionSelect.options[directionSelect.selectedIndex].disabled) {
            const available = unsolved[0];
            if (available) directionSelect.value = available.direction;
        }
    }

    function handleHintListClick(e) {
        if (e.target.tagName === 'LI') {
            const { number, direction } = e.target.dataset;
            if (document.querySelector(`li[data-number='${number}'][data-direction='${direction}']`).classList.contains('solved')) return;
            
            clueNumberSelect.value = number;
            directionSelect.value = direction;
            handleClueSelection();
        }
    }

    function highlightClue() {
        document.querySelectorAll('#puzzle-grid td').forEach(c => c.classList.remove('highlight'));
        const clue = gameState.currentClue;
        if (!clue) return;

        for (let i = 0; i < clue.word.length; i++) {
            const r = clue.row + (clue.direction === 'down' ? i : 0);
            const c = clue.col + (clue.direction === 'across' ? i : 0);
            gridElement.rows[r].cells[c].classList.add('highlight');
        }
    }

    function startTimer() {
        if (gameState.timerId) clearInterval(gameState.timerId);
        timerElement.textContent = formatTime(gameState.time);
        gameState.timerId = setInterval(() => {
            if (gameState.isPaused) return;
            gameState.time--;
            timerElement.textContent = formatTime(gameState.time);
            if (gameState.time <= 0) endGame(false);
        }, 1000);
    }

    function togglePause() {
        gameState.isPaused = !gameState.isPaused;
        pauseBtn.textContent = gameState.isPaused ? '재개' : '일시정지';
        modalTitle.textContent = "일시정지됨";
        modalMessage.textContent = "게임을 다시 시작하려면 '재개' 버튼을 누르세요.";
        highscoreInputWrapper.classList.add('hidden');
        restartBtn.classList.toggle('hidden', !gameState.isPaused);
        modalOverlay.classList.toggle('hidden', !gameState.isPaused);
    }

    function formatTime(seconds) {
        const min = Math.floor(seconds / 60);
        const sec = seconds % 60;
        return `${String(min).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
    }

    // --- 6. 게임 종료 ---
    function endGame(isWin) {
        clearInterval(gameState.timerId);
        modalOverlay.classList.remove('hidden');
        restartBtn.classList.remove('hidden');
        pauseBtn.disabled = true;

        if (isWin) {
            modalTitle.textContent = "🎉 축하합니다! 🎉";
            modalMessage.textContent = `모든 단어를 맞추셨습니다! 최종 점수: ${gameState.score}`;
            confetti({ particleCount: 150, spread: 90, origin: { y: 0.6 } });
            
            const highScore = localStorage.getItem('crosswordHighScore') || 0;
            if (gameState.score > highScore) {
                modalMessage.textContent += "\n최고 기록 경신! 이름을 남겨주세요.";
                highscoreInputWrapper.classList.remove('hidden');
            }
        } else {
            modalTitle.textContent = "시간 초과 😥";
            modalMessage.textContent = `아쉽지만 다음 기회에! 점수: ${gameState.score}`;
            highscoreInputWrapper.classList.add('hidden');
        }
    }

    function saveHighScore() {
        const name = playerNameInput.value.trim();
        if (name) {
            localStorage.setItem('crosswordHighScore', gameState.score);
            localStorage.setItem('crosswordHighScorer', name);
            highscoreInputWrapper.classList.add('hidden');
            modalMessage.textContent = `점수(${gameState.score})가 ${name}님의 이름으로 저장되었습니다!`;
        }
    }

    // --- 초기 실행 ---
    init();
});

// CSS에 shake 애니메이션 추가 필요
const styleSheet = document.createElement("style");
styleSheet.type = "text/css";
styleSheet.innerText = `@keyframes shake {
  10%, 90% { transform: translate3d(-1px, 0, 0); }
  20%, 80% { transform: translate3d(2px, 0, 0); }
  30%, 50%, 70% { transform: translate3d(-4px, 0, 0); }
  40%, 60% { transform: translate3d(4px, 0, 0); }
}`;
document.head.appendChild(styleSheet);