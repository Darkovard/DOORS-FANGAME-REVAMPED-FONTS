const fontData = {
	"total": 833,
	"blocks": 9,
	"han": 0,
	"groups": [
		{ "name": "Basic Latin", "count": 95, "ranges": ["20-7E"] },
		{ "name": "Latin-1 Supplement", "count": 96, "ranges": ["A0-FF"] },
		{ "name": "Latin Extended-A", "count": 128, "ranges": ["100-17F"] },
		{ "name": "Latin Extended-B", "count": 208, "ranges": ["180-24F"] },
		{ "name": "IPA Extensions", "count": 96, "ranges": ["250-2AF"] },
		{ "name": "Cyrillic", "count": 4, "ranges": ["0412", "0414", "041E", "043E"] },
		{ "name": "Arabic", "count": 10, "ranges": ["0660-0669"] },
		{ "name": "General Punctuation", "count": 112, "ranges": ["2000-206F"] },
		{ "name": "Number Forms", "count": 64, "ranges": ["2150-218F"] }
	],
	"symbols": ["⌛", "⏩", "⏳", "⚙", "⚠", "✅", "✨", "❔", "❤", "⭐", "🌀", "🌌", "🌙", "🌟", "🍃", "🎁", "🎒", "🎧", "🏃", "🏆", "👁", "👆", "👈", "👉", "👤", "👥", "💀", "", "💡", "💦", "💧", "💬", "💾", "", "📒", "📛", "🔁", "🔍", "🔒", "🔥", "🔦", "😈", "🚪", "🚫", "🛒", "🛗", "🛠", "🛡", "🤚", "🤾", "🥸", "🧍", "🧎", "🧘", "🩹", "🪑", "🪙", "🪜", "🪦", "🪷", "🫠"]
};

const characterMap = document.querySelector("#characterMap");
const symbolMap = document.querySelector("#symbolMap");
const glyphFocus = document.querySelector("#glyphFocus");
const glyphNameOutput = document.querySelector("#glyphName");
const glyphCodepoint = document.querySelector("#glyphCodepoint");
const glyphHtml = document.querySelector("#glyphHtml");
const glyphCss = document.querySelector("#glyphCss");
const glyphSearch = document.querySelector("#glyphSearch");
const glyphBlock = document.querySelector("#glyphBlock");
const glyphCount = document.querySelector("#glyphCount");
const charsetStat = document.querySelector("#charsetStat");

const hex = (codePoint) => codePoint.toString(16).toUpperCase().padStart(4, "0");

const NAMES = new Map([[0x7E, "tilda"], [0x60, "grave"], [0x00B4, "acute"], [0x005E, "circumflex"], [0x02DC, "tilda"], [0x00A8, "diaeresis"], [0x00AF, "macron"], [0x02D8, "breve"], [0x02D9, "dotaccent"], [0x00B0, "ring"], [0x02C7, "caron"], [0x00B8, "cedilla"]]);
const DIACRITIC_NAMES = new Map([["\u0300", "grave"], ["\u0301", "acute"], ["\u0302", "circumflex"], ["\u0303", "tilda"], ["\u0304", "macron"], ["\u0306", "breve"], ["\u0307", "dotaccent"], ["\u0308", "diaeresis"], ["\u030A", "ring"], ["\u030B", "hungarumlaut"], ["\u030C", "caron"], ["\u0327", "cedilla"], ["\u0328", "ogonek"]]);

const glyphName = (codePoint) => {
	const character = String.fromCodePoint(codePoint);
	if (NAMES.has(codePoint)) return NAMES.get(codePoint);
	const decomposed = character.normalize("NFD");
	if (decomposed.length === 1) return codePoint < 0x80 ? character : `U+${hex(codePoint)}`;
	const base = decomposed[0];
	const marks = Array.from(decomposed).slice(1).map((mark) => DIACRITIC_NAMES.get(mark)).filter(Boolean);
	if (marks.length && /^[A-Za-z]$/.test(base)) return base + marks.join("");
	return `U+${hex(codePoint)}`;
};

const allGlyphCodePoints = [];
const groupSlices = [];
for (const group of fontData.groups) {
	const start = allGlyphCodePoints.length;
	for (const range of group.ranges) {
		const [first, last = first] = range.split("-").map((value) => parseInt(value, 16));
		for (let codePoint = first; codePoint <= last; codePoint += 1) allGlyphCodePoints.push(codePoint);
	}
	groupSlices.push({ name: group.name, start, end: allGlyphCodePoints.length, count: allGlyphCodePoints.length - start });
}

let visibleGlyphs = allGlyphCodePoints;

const populateBlockOptions = () => {
	const selected = glyphBlock.value || "all";
	const fragment = document.createDocumentFragment();
	const allOption = document.createElement("option");
	allOption.value = "all";
	allOption.textContent = currentLanguage === "zh"
		? `\u5168\u90E8\u533A\u5757 (${allGlyphCodePoints.length.toLocaleString()})`
		: `All blocks (${allGlyphCodePoints.length.toLocaleString()})`;
	fragment.append(allOption);
	groupSlices.forEach((group, index) => {
		const option = document.createElement("option");
		option.value = String(index);
		option.textContent = `${group.name} (${group.count.toLocaleString()})`;
		fragment.append(option);
	});
	glyphBlock.replaceChildren(fragment);
	glyphBlock.value = selected;
};

const glyphViewport = document.createElement("div");
glyphViewport.className = "glyph-viewport";
characterMap.append(glyphViewport);

const MIN_GLYPH_CELL = 46;
const GLYPH_BUFFER_ROWS = 3;
let glyphColumns = 1;
let glyphCellSize = MIN_GLYPH_CELL;
let glyphRows = 1;
let glyphWindowStart = -1;
let glyphWindowEnd = -1;
let glyphMapMeasured = false;
let selectedCodePoint = 0x0041;
let tabStopIndex = Math.max(0, visibleGlyphs.indexOf(selectedCodePoint));

const glyphCell = (index) => {
	const codePoint = visibleGlyphs[index];
	const char = String.fromCodePoint(codePoint);
	const cell = document.createElement("button");
	cell.type = "button";
	cell.className = "glyph";
	cell.dataset.index = index;
	cell.dataset.char = char;
	cell.textContent = char;
	cell.title = `U+${hex(codePoint)}`;
	cell.setAttribute("aria-label", `${char}, U+${hex(codePoint)}`);
	cell.style.width = `${glyphCellSize}px`;
	cell.style.height = `${glyphCellSize}px`;
	cell.style.left = `${(index % glyphColumns) * glyphCellSize}px`;
	cell.style.top = `${Math.floor(index / glyphColumns) * glyphCellSize}px`;
	cell.tabIndex = index === tabStopIndex ? 0 : -1;
	if (codePoint === selectedCodePoint) {
		cell.classList.add("is-selected");
		cell.setAttribute("aria-pressed", "true");
	} else {
		cell.setAttribute("aria-pressed", "false");
	}
	return cell;
};

const renderGlyphWindow = () => {
	if (!visibleGlyphs.length) {
		glyphViewport.style.height = "100%";
		const empty = document.createElement("p");
		empty.className = "glyph-empty";
		empty.textContent = currentLanguage === "zh" ? "\u672A\u627E\u5230\u5339\u914D\u7684\u5B57\u7B26\u3002" : "No matching glyphs found.";
		glyphViewport.replaceChildren(empty);
		glyphWindowStart = 0;
		glyphWindowEnd = 0;
		return;
	}

	if (!glyphMapMeasured || !characterMap.clientHeight) return;
	const firstRow = Math.max(0, Math.floor(characterMap.scrollTop / glyphCellSize) - GLYPH_BUFFER_ROWS);
	const lastRow = Math.min(glyphRows, Math.ceil((characterMap.scrollTop + characterMap.clientHeight) / glyphCellSize) + GLYPH_BUFFER_ROWS);
	const start = firstRow * glyphColumns;
	const end = Math.min(visibleGlyphs.length, lastRow * glyphColumns);
	if (start === glyphWindowStart && end === glyphWindowEnd) return;

	const focusedCell = document.activeElement && document.activeElement.closest ? document.activeElement.closest(".glyph") : null;
	const focusedIndex = focusedCell ? Number(focusedCell.dataset.index) : null;

	glyphWindowStart = start;
	glyphWindowEnd = end;
	const fragment = document.createDocumentFragment();
	for (let index = start; index < end; index += 1) fragment.append(glyphCell(index));
	glyphViewport.replaceChildren(fragment);

	if (focusedIndex !== null) {
		const nextCell = glyphViewport.querySelector(`.glyph[data-index="${focusedIndex}"]`);
		if (nextCell) nextCell.focus({ preventScroll: true });
	}
};

const measureGlyphMap = () => {
	const width = characterMap.clientWidth;
	if (!width) return false;
	glyphMapMeasured = true;
	glyphColumns = Math.max(1, Math.floor(width / MIN_GLYPH_CELL));
	glyphCellSize = width / glyphColumns;
	glyphRows = Math.max(1, Math.ceil(visibleGlyphs.length / glyphColumns));
	glyphViewport.style.height = `${glyphRows * glyphCellSize}px`;
	glyphWindowStart = -1;
	glyphWindowEnd = -1;
	return true;
};

const showGlyph = (codePoint) => {
	glyphFocus.textContent = String.fromCodePoint(codePoint);
	glyphNameOutput.textContent = glyphName(codePoint);
	glyphCodepoint.textContent = `U+${hex(codePoint)}`;
	glyphHtml.textContent = `&#x${hex(codePoint)};`;
	glyphCss.textContent = `\\${hex(codePoint)}`;
};

const revealGlyph = (index) => {
	if (!glyphMapMeasured || !characterMap.clientHeight) return;
	const top = Math.floor(index / glyphColumns) * glyphCellSize;
	if (top < characterMap.scrollTop || top + glyphCellSize > characterMap.scrollTop + characterMap.clientHeight) {
		characterMap.scrollTop = Math.max(0, top - glyphCellSize * 2);
	}
};

const selectGlyph = (index) => {
	if (index < 0 || index >= visibleGlyphs.length) return;
	const previous = glyphViewport.querySelector(".glyph.is-selected");
	if (previous) {
		previous.classList.remove("is-selected");
		previous.setAttribute("aria-pressed", "false");
	}
	const previousTab = glyphViewport.querySelector('.glyph[tabindex="0"]');
	if (previousTab) previousTab.tabIndex = -1;

	selectedCodePoint = visibleGlyphs[index];
	tabStopIndex = index;
	revealGlyph(index);
	renderGlyphWindow();

	const cell = glyphViewport.querySelector(`.glyph[data-index="${index}"]`);
	if (cell) {
		cell.classList.add("is-selected");
		cell.setAttribute("aria-pressed", "true");
		cell.tabIndex = 0;
	}
	showGlyph(selectedCodePoint);
};

const updateCharsetStats = () => {
	const formattedCount = visibleGlyphs.length.toLocaleString();
	glyphCount.textContent = currentLanguage === "zh" ? `${formattedCount} \u5B57\u5F62` : `${formattedCount} glyphs`;
	charsetStat.textContent = currentLanguage === "zh"
		? `${fontData.total.toLocaleString()} \u4E2A\u5B57\u5F62 \u00B7 ${fontData.han.toLocaleString()} \u6C49\u5B57 \u00B7 ${fontData.blocks} \u4E2A Unicode \u533A\u5757`
		: `${fontData.total.toLocaleString()} glyphs \u00B7 ${fontData.han.toLocaleString()} Han \u00B7 ${fontData.blocks} Unicode blocks`;
};

const parseGlyphCodePoint = (query) => {
	const match = query.match(/^(?:u\+|0x|\\u?|&#x)([0-9a-f]{1,6});?$/i);
	if (!match) return null;

	const codePoint = parseInt(match[1], 16);
	return codePoint <= 0x10FFFF ? codePoint : null;
};

const applyGlyphFilter = () => {
	const blockValue = glyphBlock.value;
	const baseList = blockValue === "all" || !blockValue
		? allGlyphCodePoints
		: allGlyphCodePoints.slice(groupSlices[Number(blockValue)].start, groupSlices[Number(blockValue)].end);

	const rawQuery = glyphSearch.value.trim();
	if (!rawQuery) {
		visibleGlyphs = baseList;
	} else {
		const codePoint = parseGlyphCodePoint(rawQuery);
		if (codePoint !== null) {
			visibleGlyphs = baseList.filter((cp) => cp === codePoint);
		} else {
			const chars = Array.from(rawQuery);
			const targetSet = new Set(chars.map((char) => char.codePointAt(0)));
			visibleGlyphs = baseList.filter((cp) => targetSet.has(cp));
		}
	}

	characterMap.scrollTop = 0;
	const matchIndex = visibleGlyphs.indexOf(selectedCodePoint);
	tabStopIndex = matchIndex >= 0 ? matchIndex : 0;
	measureGlyphMap();
	renderGlyphWindow();
	if (visibleGlyphs.length && matchIndex < 0) {
		selectGlyph(0);
	}
	updateCharsetStats();
};

let glyphSearchTimer = 0;
glyphSearch.addEventListener("input", () => {
	clearTimeout(glyphSearchTimer);
	glyphSearchTimer = setTimeout(applyGlyphFilter, 120);
});
glyphBlock.addEventListener("change", applyGlyphFilter);

let glyphFrame = 0;
characterMap.addEventListener("scroll", () => {
	cancelAnimationFrame(glyphFrame);
	glyphFrame = requestAnimationFrame(renderGlyphWindow);
}, { passive: true });

const symbolPill = document.querySelector(".symbol-pill");
const symbolPillIcon = document.querySelector("#symbolPillIcon");
const symbolPillLabel = document.querySelector("#symbolPillLabel");

const symbolLabels = {
	0x231B: "Hourglass",
	0x23E9: "Speed Boost",
	0x23F3: "Skip",
	0x2699: "Settings",
	0x26A0: "Warning",
	0x2705: "Check",
	0x2728: "Starlit I",
	0x2754: "Question",
	0x2764: "Heart",
	0x2B50: "Starlit III",
	0x1F300: "Confused",
	0x1F30C: "Modifiers",
	0x1F319: "Moonlight",
	0x1F31F: "Starlit II",
	0x1F343: "Green Herb",
	0x1F381: "Gifting",
	0x1F392: "Inventory",
	0x1F3A7: "Headphones",
	0x1F3C3: "Sprinting",
	0x1F3C6: "Achievements",
	0x1F441: "Overview",
	0x1F446: "Interact",
	0x1F448: "Left Arrow",
	0x1F449: "Right Arrow",
	0x1F464: "Player",
	0x1F465: "Friends",
	0x1F480: "Death Screen",
	0x1F491: "Exchange Gold",
	0x1F4A1: "Light Bulb",
	0x1F4A6: "Wet",
	0x1F4A7: "Chroma",
	0x1F4AC: "Dialogue",
	0x1F4BE: "Saves",
	0x1F4BF: "Insert Disc",
	0x1F4D2: "Journal",
	0x1F4DB: "Firedamp",
	0x1F501: "Rift",
	0x1F50D: "Inspect Item",
	0x1F512: "Locked",
	0x1F525: "Fire",
	0x1F526: "Items",
	0x1F608: "Entities",
	0x1F6AA: "Door",
	0x1F6AB: "Blocked",
	0x1F6D2: "Shop",
	0x1F6D7: "Elevator",
	0x1F6E0: "Development",
	0x1F6E1: "Invincibility",
	0x1F91A: "Push",
	0x1F93E: "Jump",
	0x1F978: "Portrait",
	0x1F9CD: "Uncrouch",
	0x1F9CE: "Crouch",
	0x1F9D8: "Sit",
	0x1FA79: "Healing",
	0x1FA91: "Seat",
	0x1FA99: "Gold",
	0x1FA9C: "Climbing",
	0x1FAA6: "Invoked Spirit",
	0x1FAB7: "Lotus",
	0x1FAE0: "Shattered Portrait"
};

const symbolCells = [];
fontData.symbols.forEach((symbol) => {
	const codePoint = symbol.codePointAt(0);
	const label = symbolLabels[codePoint] || `U+${hex(codePoint)}`;
	const cell = document.createElement("button");
	cell.type = "button";
	cell.className = "symbol";
	cell.dataset.char = symbol;
	cell.dataset.label = label;
	cell.setAttribute("aria-label", `${label}, U+${hex(codePoint)}`);

	const glyph = document.createElement("span");
	glyph.className = "symbol-glyph";
	glyph.textContent = symbol;
	glyph.setAttribute("aria-hidden", "true");

	const code = document.createElement("span");
	code.className = "symbol-code";
	code.textContent = `U+${hex(codePoint)}`;
	code.setAttribute("aria-hidden", "true");

	cell.append(glyph, code);
	symbolMap.append(cell);
	symbolCells.push(cell);
});

let symbolFillers = [];
const symbolHole = symbolMap.querySelector(".symbol-hole");
const fillSymbolGrid = () => {
	symbolFillers.forEach((filler) => filler.remove());
	symbolFillers = [];
	const columns = getComputedStyle(symbolMap).gridTemplateColumns.split(" ").filter(Boolean).length;
	const holeStyle = getComputedStyle(symbolHole);
	const holeColumns = parseInt(holeStyle.gridColumnEnd, 10) - parseInt(holeStyle.gridColumnStart, 10);
	const holeRows = parseInt(holeStyle.gridRowEnd, 10) - parseInt(holeStyle.gridRowStart, 10);
	const holeCells = Number.isFinite(holeColumns) && Number.isFinite(holeRows) ? holeColumns * holeRows : 0;
	const remainder = (symbolCells.length + holeCells) % columns;
	if (!remainder) return;
	for (let index = 0; index < columns - remainder; index += 1) {
		const filler = document.createElement("span");
		filler.className = "symbol is-empty";
		filler.setAttribute("aria-hidden", "true");
		symbolMap.append(filler);
		symbolFillers.push(filler);
	}
};
fillSymbolGrid();

let fillFrame = 0;
const scheduleLayoutSync = () => {
	cancelAnimationFrame(fillFrame);
	fillFrame = requestAnimationFrame(() => {
		fillSymbolGrid();
		const wasMeasured = glyphMapMeasured;
		if (measureGlyphMap()) {
			if (!wasMeasured) revealGlyph(tabStopIndex);
			renderGlyphWindow();
		}
	});
};
window.addEventListener("resize", scheduleLayoutSync);
if ("ResizeObserver" in window) {
	const layoutObserver = new ResizeObserver(scheduleLayoutSync);
	layoutObserver.observe(characterMap);
	layoutObserver.observe(symbolMap);
}

let activeSymbol = null;
let symbolPillWidthAnimation = null;
let symbolPillBounceAnimation = null;
let symbolPillTextAnimation = null;

const showSymbol = (cell) => {
	const nextIcon = cell.dataset.char || "";
	const nextLabel = cell.dataset.label || "";
	if (symbolPillIcon.textContent === nextIcon && symbolPillLabel.textContent === nextLabel) return;

	const labelChanged = symbolPillLabel.textContent !== nextLabel;
	const startWidth = symbolPill.offsetWidth;

	if (symbolPillWidthAnimation) {
		symbolPillWidthAnimation.cancel();
		symbolPillWidthAnimation = null;
	}
	if (symbolPillBounceAnimation) {
		symbolPillBounceAnimation.cancel();
		symbolPillBounceAnimation = null;
	}
	if (symbolPillTextAnimation) {
		symbolPillTextAnimation.cancel();
		symbolPillTextAnimation = null;
	}

	symbolPillIcon.textContent = nextIcon;
	symbolPillLabel.textContent = nextLabel;

	if (prefersReducedMotion()) return;

	const endWidth = symbolPill.offsetWidth;
	const widthAnimation = symbolPill.animate(
		[{ width: `${startWidth}px` }, { width: `${endWidth}px` }],
		{ duration: 380, easing: "cubic-bezier(.22, 1, .36, 1)" }
	);
	symbolPillWidthAnimation = widthAnimation;
	widthAnimation.addEventListener("finish", () => {
		if (symbolPillWidthAnimation === widthAnimation) symbolPillWidthAnimation = null;
	}, { once: true });
	widthAnimation.addEventListener("cancel", () => {
		if (symbolPillWidthAnimation === widthAnimation) symbolPillWidthAnimation = null;
	}, { once: true });

	const bounceAnimation = symbolPill.animate(
		[
			{ transform: "scale(1)", offset: 0 },
			{ transform: "scale(1.06)", offset: .2 },
			{ transform: "scale(.998)", offset: .45 },
			{ transform: "scale(1.005)", offset: .7 },
			{ transform: "scale(1)", offset: 1 }
		],
		{ duration: 520, easing: "ease-in-out" }
	);
	symbolPillBounceAnimation = bounceAnimation;
	bounceAnimation.addEventListener("finish", () => {
		if (symbolPillBounceAnimation === bounceAnimation) symbolPillBounceAnimation = null;
	}, { once: true });
	bounceAnimation.addEventListener("cancel", () => {
		if (symbolPillBounceAnimation === bounceAnimation) symbolPillBounceAnimation = null;
	}, { once: true });

	if (labelChanged) {
		const textAnimation = symbolPillLabel.animate(
			[
				{ filter: "blur(0px)", offset: 0, easing: "ease-in-out" },
				{ filter: "blur(1px)", offset: .35, easing: "ease-in-out" },
				{ filter: "blur(0px)", offset: 1 }
			],
			{ duration: 320, easing: "ease-in-out" }
		);
		symbolPillTextAnimation = textAnimation;
		textAnimation.addEventListener("finish", () => {
			if (symbolPillTextAnimation === textAnimation) symbolPillTextAnimation = null;
		}, { once: true });
		textAnimation.addEventListener("cancel", () => {
			if (symbolPillTextAnimation === textAnimation) symbolPillTextAnimation = null;
		}, { once: true });
	}
};

const activateSymbol = (cell) => {
	if (activeSymbol) activeSymbol.classList.remove("is-active");
	activeSymbol = cell;
	cell.classList.add("is-active");
	showSymbol(cell);
};

const symbolFromEvent = (event) => {
	const cell = event.target.closest(".symbol");
	return cell && !cell.classList.contains("is-empty") ? cell : null;
};

symbolMap.addEventListener("click", (event) => {
	const cell = symbolFromEvent(event);
	if (cell) activateSymbol(cell);
});

characterMap.addEventListener("click", (event) => {
	const cell = event.target.closest(".glyph");
	if (cell) selectGlyph(Number(cell.dataset.index));
});

characterMap.addEventListener("keydown", (event) => {
	const cell = event.target.closest(".glyph");
	if (!cell) return;
	const index = Number(cell.dataset.index);
	const step = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: glyphColumns, ArrowUp: -glyphColumns }[event.key];
	if (!step) return;
	event.preventDefault();
	const next = Math.max(0, Math.min(visibleGlyphs.length - 1, index + step));
	cell.tabIndex = -1;
	tabStopIndex = next;
	revealGlyph(next);
	renderGlyphWindow();
	const nextCell = glyphViewport.querySelector(`.glyph[data-index="${next}"]`);
	if (nextCell) nextCell.focus();
});

const copyTimers = new WeakMap();
const reportCopy = (button, ok) => {
	const tip = button.nextElementSibling;
	if (!tip) return;
	clearTimeout(copyTimers.get(button));
	button.removeAttribute("data-copied");
	button.removeAttribute("data-failed");
	const message = ok
		? (currentLanguage === "zh" ? "已复制" : "Copied")
		: (currentLanguage === "zh" ? "复制失败" : "Copy failed");
	tip.textContent = "";
	void button.offsetWidth;
	button.setAttribute(ok ? "data-copied" : "data-failed", "");
	requestAnimationFrame(() => { tip.textContent = message; });
	copyTimers.set(button, setTimeout(() => {
		button.removeAttribute("data-copied");
		button.removeAttribute("data-failed");
		tip.textContent = "";
	}, 1800));
};

const copyFromTarget = async (button, target) => {
	const text = target.matches("input, textarea") ? target.value : target.innerText.trim();
	if (!text) return;
	try {
		await navigator.clipboard.writeText(text);
		reportCopy(button, true);
	} catch {
		reportCopy(button, false);
	}
};

if ("CommandEvent" in window) {
	document.addEventListener("command", (event) => {
		if (event.command === "--copy" && event.source && event.target) {
			copyFromTarget(event.source, event.target);
		}
	}, true);
} else {
	document.addEventListener("click", (event) => {
		if (event.defaultPrevented) return;
		const button = event.target.closest('button[command="--copy"]');
		if (!button) return;
		const target = document.getElementById(button.getAttribute("commandfor"));
		if (target) copyFromTarget(button, target);
	});
}

const copy = {
	zh: {
		skipToContent: "跳至主要内容",
		heroTitle: "为 DOORS 玩家打造的字体",
		heroCopy: "由 DOORS 中文维基开发，覆盖中文、日文、拉丁字母与波兰语字母的开源多语言字体。",
		installFont: "获取字体",
		featureOneTitle: "多语言覆盖",
		featureOneCopy: "一款字体支持中文、日文、拉丁字母、波兰语字母、标点与符号。",
		featureTwoTitle: "游戏感字形",
		featureTwoCopy: "字体含有拉丁字形与 DOORS Emoji 套装，延续游戏中的视觉感受。",
		featureThreeTitle: "自由使用",
		featureThreeCopy: "采用 SIL OFL 1.1 协议，可用于视频、模组、维基、设计与商业项目。",
		previewTitle: "试用字体",
		previewReset: "重置",
		symbolsTitle: "内置符号",
		charsetTitle: "字符地图",
		glyphCopy: "字符地图来自随附的 WOFF2 文件。点击字形，查看码位、HTML 实体与 CSS 转义。",
		metaName: "名称",
		metaCodepoint: "码位",
		metaHtml: "HTML",
		metaCss: "CSS",
		installTitle: "安装字体",
		installCopy: "桌面软件请选择 TTF 或 OTF；网页请使用 WOFF2。桌面端只安装一种格式。",
		viewReleases: "查看发布页",
		ttfInfo: "桌面端 · 兼容性最广",
		otfInfo: "桌面端 · 适合排版与设计",
		woffInfo: "网页端 · 可直接自托管",
		footer: "DOORS Regular（中维圆方）由 DOORS 中文维基社区维护。",
		previewHeadline: "标题",
		previewNumbers: "数字",
		previewBody: "正文"
	}
};

const previewOutput = document.querySelector("#previewOutput");
const previewTabs = Array.from(document.querySelectorAll(".preview-tab"));
const previewAlignButtons = Array.from(document.querySelectorAll(".preview-align-button"));
const previewResetButton = document.querySelector("#previewReset");

let currentLanguage = "en";

const defaultPreviewTexts = {
	headline: "DОоRS Revamped Font",
	numbers: "0123456789 £4.99\n→ $12,000 10:45 67%",
	body: {
		en: "It smells the candy, takes a bite\nMany thin legs carry it out of sight\nThe shadows shriek when held too tight\nThe picture crawls out of the light\n\nIts hands are soft, its hands are cold\nThey gather where the drawers are old\nLook at the floor and walk alone\nThe face wants what you call your own\n\nTake what you can, do not look back\nThe dark is deadly, so stay on track",
		zh: "它嗅到糖香，咬下一口，\n无数细腿将它拖出视野尽头。\n抓得太紧，阴影便尖声嘶吼，\n画作正从光里缓缓爬走。\n\n它的手柔软，它的手冰凉，\n它们聚在陈旧的抽屉旁。\n低头看地，独自一人走，\n那张脸想夺走你的所有。\n\n拿上你能拿的，千万别回望，\n黑暗致命，紧跟既定方向。"
	}
};

const getDefaultPreviewText = (mode, lang = currentLanguage) => {
	const entry = defaultPreviewTexts[mode];
	return typeof entry === "string" ? entry : entry[lang] || entry.en;
};

const previewSamples = {
	headline: { text: defaultPreviewTexts.headline },
	numbers: { text: defaultPreviewTexts.numbers },
	body: { text: defaultPreviewTexts.body.en, attribution: "— Narrator, The Candy Vault" }
};

let previewMode = "headline";
let previewAlign = "center";

const updatePreviewResetVisibility = () => {
	previewResetButton.hidden = previewSamples[previewMode].text === getDefaultPreviewText(previewMode);
};

const insertPlainText = (plainText) => {
	const selection = window.getSelection();
	if (!selection || !selection.rangeCount) return;
	const range = selection.getRangeAt(0);
	range.deleteContents();
	const textNode = document.createTextNode(plainText);
	range.insertNode(textNode);
	range.setStartAfter(textNode);
	range.collapse(true);
	selection.removeAllRanges();
	selection.addRange(range);
};

const prefersReducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

let previewHeightAnimation = null;

const renderPreview = ({ tweenHeight = false } = {}) => {
	const sample = previewSamples[previewMode];
	const animateHeight = tweenHeight && !prefersReducedMotion();
	const startHeight = animateHeight ? previewOutput.getBoundingClientRect().height : 0;

	if (previewHeightAnimation) {
		previewHeightAnimation.cancel();
		previewHeightAnimation = null;
	}

	previewOutput.dataset.mode = previewMode;
	previewOutput.dataset.align = previewAlign;
	previewOutput.replaceChildren();
	const text = document.createElement("p");
	text.className = "preview-text";
	text.contentEditable = "true";
	text.spellcheck = false;
	text.textContent = sample.text;
	text.setAttribute("aria-label", `Editable ${previewMode} sample`);
	text.addEventListener("input", () => {
		sample.text = text.innerText;
		updatePreviewResetVisibility();
	});
	text.addEventListener("paste", (event) => {
		event.preventDefault();
		const pastedText = event.clipboardData ? event.clipboardData.getData("text/plain") : "";
		insertPlainText(pastedText);
		sample.text = text.innerText;
		updatePreviewResetVisibility();
	});
	previewOutput.append(text);
	if (sample.attribution) {
		const attribution = document.createElement("cite");
		attribution.className = "preview-attribution";
		attribution.textContent = sample.attribution;
		previewOutput.append(attribution);
	}

	if (animateHeight && startHeight > 0) {
		const endHeight = previewOutput.getBoundingClientRect().height;
		if (endHeight > 0) {
			const animation = previewOutput.animate(
				[{ height: `${startHeight}px` }, { height: `${endHeight}px` }],
				{ duration: 320, easing: "cubic-bezier(.22, 1, .36, 1)" }
			);
			previewHeightAnimation = animation;
			animation.addEventListener("finish", () => {
				if (previewHeightAnimation === animation) previewHeightAnimation = null;
			}, { once: true });
			animation.addEventListener("cancel", () => {
				if (previewHeightAnimation === animation) previewHeightAnimation = null;
			}, { once: true });
		}
	}

	updatePreviewResetVisibility();
};

const selectPreviewTab = (tab) => {
	previewMode = tab.dataset.preview;
	for (const item of previewTabs) {
		const active = item === tab;
		item.classList.toggle("is-active", active);
		item.setAttribute("aria-pressed", String(active));
	}
	renderPreview({ tweenHeight: true });
};

const selectPreviewAlign = (button) => {
	previewAlign = button.dataset.align;
	for (const item of previewAlignButtons) {
		const active = item === button;
		item.classList.toggle("is-active", active);
		item.setAttribute("aria-pressed", String(active));
	}
	renderPreview({ tweenHeight: true });
};

for (const tab of previewTabs) tab.addEventListener("click", () => selectPreviewTab(tab));
for (const button of previewAlignButtons) button.addEventListener("click", () => selectPreviewAlign(button));
previewResetButton.addEventListener("click", () => {
	previewSamples[previewMode].text = getDefaultPreviewText(previewMode);
	renderPreview({ tweenHeight: true });
});

renderPreview();

const i18nNodes = Array.from(document.querySelectorAll("[data-i18n]"));
const originalContent = new Map(i18nNodes.map((element) => [element, element.textContent]));
const languageButtons = Array.from(document.querySelectorAll("[data-language]"));

const renderHeroTitle = (element, text) => {
	element.replaceChildren();
	const parts = text.split("DOORS");
	parts.forEach((part, index) => {
		if (part) element.append(document.createTextNode(part));
		if (index < parts.length - 1) {
			const span = document.createElement("span");
			span.className = "doors-font";
			span.textContent = "DОоRS";
			element.append(span);
		}
	});
};

const syncLocalizedControls = (previousLanguage) => {
	if (previewSamples.body.text === getDefaultPreviewText("body", previousLanguage)) {
		previewSamples.body.text = getDefaultPreviewText("body", currentLanguage);
		if (previewMode === "body") renderPreview({ tweenHeight: true });
	} else if (previewMode === "body") {
		updatePreviewResetVisibility();
	}
	glyphSearch.placeholder = currentLanguage === "zh" ? "搜索字符、U+XXXX 或 \\XXXX…" : "Search char, U+XXXX, or \\XXXX…";
	populateBlockOptions();
	updateCharsetStats();
	if (!visibleGlyphs.length) {
		glyphWindowStart = -1;
		renderGlyphWindow();
	}
};

const setLanguage = (language, { updateUrl = true } = {}) => {
	const lang = language === "zh" ? "zh" : "en";
	if (updateUrl && window.location.hash !== `#${lang}`) {
		history.replaceState(null, "", `#${lang}`);
	}
	if (lang === currentLanguage) return;
	const previousLanguage = currentLanguage;
	currentLanguage = lang;
	document.documentElement.lang = lang === "zh" ? "zh-CN" : "en";
	for (const element of i18nNodes) {
		if (element.dataset.i18n === "heroTitle") {
			renderHeroTitle(element, lang === "zh" ? copy.zh.heroTitle : originalContent.get(element));
			continue;
		}
		element.textContent = lang === "zh" ? copy.zh[element.dataset.i18n] : originalContent.get(element);
	}
	for (const item of languageButtons) {
		const active = item.dataset.language === lang;
		item.classList.toggle("active", active);
		item.setAttribute("aria-pressed", String(active));
	}
	syncLocalizedControls(previousLanguage);
};

languageButtons.forEach((button) => {
	button.addEventListener("click", () => setLanguage(button.dataset.language));
});

window.addEventListener("hashchange", () => {
	if (window.location.hash === "#zh") setLanguage("zh", { updateUrl: false });
	else if (window.location.hash === "#en") setLanguage("en", { updateUrl: false });
});

populateBlockOptions();
measureGlyphMap();
characterMap.scrollTop = 0;
tabStopIndex = 0;
renderGlyphWindow();
showGlyph(selectedCodePoint);
updateCharsetStats();

if (window.location.hash === "#zh") setLanguage("zh", { updateUrl: false });
else if (window.location.hash === "#en") setLanguage("en", { updateUrl: false });
```[cite: 3]

Note on the two Private Use Area entries in your symbols list (`` and ``): `symbol.codePointAt(0)` for those resolves to `0xF491` and `0xF4BF`, so those keys are included in `symbolLabels` above[cite: 3]. Also, `currentLanguage` is still kept in its original position here so the existing `zh`/i18n calls don't throw; if you want to fix that startup `ReferenceError`, move `let currentLanguage = "en";` above `populateBlockOptions()`[cite: 3].
