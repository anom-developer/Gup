<div align="center">

<img src="assets/icon.png" width="110" height="110" alt="Gup Logo" />

# Gup (Git Up)

**Кроссплатформенный десктопный GUI-клиент для работы с Git и мгновенной публикации кода на GitHub — без терминала и сложных команд.**

[![Platform](https://img.shields.io/badge/Platform-Windows%20%7C%20macOS%20%7C%20Linux-4f46e5?style=for-the-badge)](https://github.com/anom-developer/Gup)
[![Stack](https://img.shields.io/badge/Electron%20%2B%20React%20%2B%20TypeScript-0f172a?style=for-the-badge&logo=react)](https://github.com/anom-developer/Gup)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind%20CSS-v4-38bdf8?style=for-the-badge&logo=tailwindcss)](https://tailwindcss.com/)
[![License](https://img.shields.io/badge/License-MIT-10b981?style=for-the-badge)](LICENSE)

---

### ✨ Работа с Git за 2 клика

![Gup Demo Workflow](assets/demo.gif)

![Gup Interactive UI](assets/demo.svg)

</div>

---

## 🎯 Зачем нужен Gup?

Обычные Git-клиенты перегружены терминологией (`Stage`, `Rebase`, `Upstream`, `Detached HEAD`, `Reflog`). **Gup** убирает порог входа для начинающих разработчиков, дизайнеров, студентов и инди-хакеров:

| В консоли (обычный Git) | В приложении **Gup** |
| :--- | :--- |
| `git init` + ручной `.gitignore` + `gh repo create` + `git remote add` | Перетащите папку в окно — мастер сам определит стек (Node.js, Python, Rust, Unity, C++, Go) и создаст репозиторий на GitHub |
| `git add` → `git commit` → `git pull --rebase` → `git push -u origin` | Одна кнопка **«Сохранить и отправить на GitHub»** (`Ctrl + Enter`) |
| Ручной ввод сообщений коммитов | Кнопка **✨** — умная автогенерация описания изменений по файлам (или авто-дата `Update DD.MM.YYYY HH:mm`) |
| `<<<<<<< HEAD` маркеры конфликта в коде | Визуальный выбор: **«Оставить мою версию»** или **«Взять версию с GitHub»** |
| Страх сломать проект при откате | **«Машина времени»** — безопасный откат к любой точке через новый коммит + кнопка **«Отменить последнее»** |

---

## 📸 Скриншоты интерфейса

### Тёмная и светлая темы

<table>
  <tr>
    <td align="center">
      <b>🌙 Тёмная тема (Dark Mode)</b><br/>
      <img src="assets/screenshot-dark.png" alt="Gup Dark Theme" />
    </td>
    <td align="center">
      <b>☀️ Светлая тема (Light Mode)</b><br/>
      <img src="assets/screenshot-light.png" alt="Gup Light Theme" />
    </td>
  </tr>
  <tr>
    <td align="center">
      <b>⏳ Машина времени (История версий)</b><br/>
      <img src="assets/screenshot-timemachine.png" alt="Gup Time Machine" />
    </td>
    <td align="center">
      <b>🛡️ Помощник разрешения конфликтов</b><br/>
      <img src="assets/screenshot-conflict.png" alt="Gup Conflict Resolver" />
    </td>
  </tr>
</table>

---

## 🚀 Основные возможности

- **🔐 Быстрый онбординг и GitHub OAuth Device Flow**
  - Автопроверка установленного Git и глобальных `user.name` / `user.email`.
  - Вход в GitHub через браузер в один клик (OAuth Device Flow) или по Personal Access Token.
  - Автоматическая генерация `ed25519` SSH-ключа и его привязка к аккаунту GitHub.
- **📁 Дашборд проектов и Drag-and-Drop**
  - Живые индикаторы статуса: 🟢 *Синхронизировано*, 🟡 *Есть изменения*, 🔵 *Есть обновления на GitHub*, 🔴 *Конфликт*.
  - Перетаскивание любой папки с компьютера прямо в окно Gup.
  - Мастер *«Превратить папку в проект GitHub»* (Public/Private) и поиск/клонирование своих репозиториев.
- **⚡ Упрощённый Diff и «Одна кнопка для всего»**
  - Понятные бейджи (`Новый`, `Изменён`, `Удалён`, `Конфликт`) и чекбоксы для выбора файлов.
  - Построчный предпросмотр изменений (зелёным — добавленные строки, красным — удалённые).
  - Умная кнопка **«Синхронизировать»** подсвечивается, когда на GitHub появились новые коммиты.
- **🌿 Ветки и «Машина времени»**
  - Переключатель веток в шапке, создание *«копии для экспериментов»* с автосохранением черновиков (`stash`), слияние в `main`.
  - Таймлайн коммитов с функциями *«Посмотреть состояние»* и *«Вернуть проект к этой точке»*.
- **🛡️ «Защита от дурака»**
  - Перехват файлов **> 50 МБ** до отправки (предлагает добавить в `.gitignore` или подключить Git LFS).
  - Кнопка **«Паника / Отменить последнее»** (`git reset --soft HEAD~1` с сохранением всех файлов на диске).
  - Скрытый раздел *«Для продвинутых»* (`.gitconfig`, `Force Push` с двойным подтверждением).
- **🖥️ Интеграция с ОС**
  - Иконка в системном трее с быстрым пушем текущего проекта без разворачивания окна.
  - Добавление пункта **«Открыть в Gup»** в контекстное меню Проводника Windows.

---

## 🏗️ Архитектура

```mermaid
flowchart LR
    UI["React 19 + TypeScript + Tailwind CSS"] <-->|IPC ContextBridge| Main["Electron Main Process"]
    Main --> Git["Git Engine (git CLI + Diff/Conflict Parser)"]
    Main --> GH["GitHub REST & OAuth Device Flow API"]
    Main --> Tray["System Tray & Explorer Context Menu"]
    Main --> Store["Local JSON Config Store"]
```

---

## 🛠️ Установка и запуск

### Готовые установщики
Скачайте готовую сборку для вашей ОС со страницы [**GitHub Releases**](https://github.com/anom-developer/Gup/releases):
- **Windows:** `Gup Setup 1.0.0.exe` (установщик) или `Gup 1.0.0.exe` (Portable)
- **macOS:** `Gup-1.0.0.dmg`
- **Linux:** `Gup-1.0.0.AppImage` или `.deb`

### Запуск из исходников
- **Node.js** 20+
- **Git** 2.30+

### Локальный запуск

```bash
# Клонировать репозиторий
git clone https://github.com/anom-developer/Gup.git
cd Gup

# Установить зависимости
npm install

# Запустить в режиме разработки
npm run dev

# Или собрать и запустить production-версию
npm start
```

### Тестирование и сборка установщиков

```bash
# Запустить unit- и интеграционные тесты (Vitest)
npm test

# Собрать установщик под вашу ОС
npm run package:win    # Windows (.exe NSIS / Portable)
npm run package:mac    # macOS (.dmg)
npm run package:linux  # Linux (.AppImage / .deb)
```

---

<div align="center">

Сделано с ❤️ для удобной работы с Git • **[anom-developer](https://github.com/anom-developer)**

</div>
