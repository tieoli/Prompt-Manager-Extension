(function() {
    const STORAGE_KEY = "prompts";
    const DEFAULT_PROMPTS = [{ cat: "通用", title: "示例标题", content: "这里是私密的提示词正文内容" }];
    const MAX_FIELD_LENGTH = 20000;

    let panelElement = null;
    let allPrompts = [];
    let currentCat = "全部";
    let editingIdx = -1;
    let lastActiveInput = null;
    let activeStorageArea = "sync";

    document.addEventListener('mousedown', (e) => {
        const path = e.composedPath();
        const el = path[0];
        if (isEditableTarget(el) && !isPanelNode(el)) {
            lastActiveInput = el;
        }
    }, true);

    loadPrompts((prompts) => {
        allPrompts = prompts;
        createFloatingPanel();
    });

    function createFloatingPanel() {
        if (document.getElementById('prompt-master-root')) return;

        const container = document.createElement('div');
        container.id = 'prompt-master-root';
        const shadow = container.attachShadow({ mode: 'closed' });

        const root = document.createElement('div');
        root.id = 'p-panel';
        root.innerHTML = `
            <style>
                #p-panel {
                    position: fixed; top: 100px; right: 30px; width: 360px;
                    background: #f8fafc; backdrop-filter: blur(18px);
                    border: 1px solid rgba(15, 76, 129, 0.18); border-radius: 8px;
                    box-shadow: 0 18px 46px rgba(15, 23, 42, 0.18); z-index: 2147483647;
                    font-family: system-ui, -apple-system, sans-serif;
                    display: none; flex-direction: column; overflow: hidden;
                    transition: width 0.2s ease, min-height 0.2s ease, border-radius 0.2s ease, box-shadow 0.2s ease, background 0.2s ease;
                    transform-origin: top right;
                }
                #p-panel:not(:hover):not(.p-force-open) {
                    width: 28px; min-height: 76px; border-radius: 7px;
                    background: #0f4c81;
                    border-color: rgba(255,255,255,0.25);
                    box-shadow: 0 8px 18px rgba(15,76,129,0.24);
                }
                #p-panel.p-force-open {
                    min-height: min(560px, calc(100vh - 32px));
                }
                .header {
                    padding: 13px 16px; background: #0f4c81; color: #fff;
                    cursor: move; display: flex; justify-content: space-between; align-items: center;
                    min-height: 30px; transition: padding 0.2s ease, border-radius 0.2s ease, min-height 0.2s ease;
                }
                .header h2 { margin: 0; font-size: 13px; font-weight: 700; letter-spacing: 0; }
                #p-panel:not(:hover):not(.p-force-open) .header {
                    padding: 14px 0; justify-content: center; align-items: center;
                    min-height: 48px; border-radius: 7px; background: transparent;
                }
                #p-panel:not(:hover):not(.p-force-open) .header h2 {
                    position: relative; width: 18px; height: 56px; font-size: 0; letter-spacing: 0;
                }
                #p-panel:not(:hover):not(.p-force-open) .header h2::after {
                    content: "PM";
                    position: absolute; inset: 0; display: flex; align-items: center; justify-content: center;
                    color: #fff; font-size: 9px; font-weight: 800; letter-spacing: 0;
                    writing-mode: vertical-rl; text-orientation: mixed;
                }
                #p-panel:not(:hover):not(.p-force-open) .header h2::before {
                    content: "";
                    position: absolute; top: -2px; left: 50%; width: 5px; height: 5px;
                    transform: translateX(-50%); border-radius: 50%; background: #f59e0b;
                    box-shadow: 0 52px 0 rgba(255,255,255,0.68);
                }
                .top-btns { display: flex; gap: 6px; }
                .top-btns button {
                    background: rgba(255,255,255,0.14); color: #fff; border: 1px solid rgba(255,255,255,0.18);
                    font-size: 11px; padding: 5px 9px; border-radius: 6px; cursor: pointer; margin-left: 0;
                }
                .top-btns button:hover { background: rgba(255,255,255,0.24); }
                .main-content { padding: 14px; max-height: 560px; overflow-y: auto; background: #f8fafc; }
                #p-panel:not(:hover):not(.p-force-open) .top-btns,
                #p-panel:not(:hover):not(.p-force-open) .main-content,
                #p-panel:not(:hover):not(.p-force-open) .modal-overlay {
                    opacity: 0; pointer-events: none; visibility: hidden;
                }
                .nav-row {
                    display: flex; align-items: center; gap: 8px; margin-bottom: 12px;
                    border-bottom: 1px solid #e2e8f0; padding-bottom: 10px;
                }
                .tabs-container { display: flex; gap: 6px; overflow-x: auto; flex: 1; padding-bottom: 4px; }
                .tabs-container::-webkit-scrollbar { height: 3px; }
                .tabs-container::-webkit-scrollbar-thumb { background: #94a3b8; border-radius: 8px; }
                .tab {
                    padding: 5px 10px; background: #eaf2f8; border-radius: 6px; font-size: 11px;
                    cursor: pointer; white-space: nowrap; color: #335d7a; border: 1px solid transparent;
                }
                .tab:hover { border-color: rgba(15,76,129,0.18); background: #dbeaf5; }
                .tab.active { background: #0f4c81; color: #fff; }
                .add-cat-btn {
                    background: #f59e0b; border: none; color: #111827; width: 24px; height: 24px;
                    border-radius: 6px; cursor: pointer; font-weight: 800;
                }
                .add-prompt-trigger {
                    background: #ffffff; border: 1px dashed rgba(15,76,129,0.35); color: #0f4c81;
                    padding: 9px; width: 100%; border-radius: 8px; font-size: 12px; cursor: pointer;
                    margin-bottom: 14px; box-shadow: 0 1px 0 rgba(15,23,42,0.04);
                }
                .add-prompt-trigger:hover { background: #f0f7fb; border-style: solid; }
                .grid { columns: 2; column-gap: 10px; }
                .card {
                    break-inside: avoid; background: #fff; border: 1px solid #d7e3ec;
                    border-radius: 8px; padding: 12px 10px 26px; margin-bottom: 10px;
                    cursor: pointer; position: relative; transition: 0.18s ease; min-height: 26px;
                    box-shadow: 0 1px 2px rgba(15,23,42,0.05);
                }
                .card:hover {
                    background: #0f4c81; color: #fff; transform: translateY(-2px);
                    border-color: #0f4c81; box-shadow: 0 10px 20px rgba(15,76,129,0.22);
                }
                .card-title { font-weight: 700; font-size: 12px; line-height: 1.4; pointer-events: none; word-break: break-all; margin-bottom: 5px; }
                .card-actions {
                    display: flex; gap: 5px; position: absolute; bottom: 4px; right: 4px;
                    opacity: 0; transition: 0.2s;
                }
                .card:hover .card-actions, .card:focus-within .card-actions { opacity: 1; }
                .action-icon {
                    font-size: 10px; background: rgba(255,255,255,0.18); padding: 2px 6px;
                    border-radius: 5px; color: #fff; border: 1px solid rgba(255,255,255,0.28);
                    cursor: pointer;
                }
                .action-icon:hover { background: rgba(255,255,255,0.32); }
                .modal-overlay {
                    position: absolute; top: 0; left: 0; right: 0; bottom: 0;
                    background: #f8fafc; z-index: 100; display: none; flex-direction: column;
                    padding: 18px; overflow-y: auto;
                }
                .modal-overlay.active { display: flex; }
                .form-group { display: flex; flex-direction: column; gap: 10px; min-height: 0; }
                .form-group input, .form-group textarea {
                    padding: 9px 10px; border: 1px solid #cbd5e1; border-radius: 8px; font-size: 12px;
                    outline-color: #0f4c81; background: #fff; color: #0f172a;
                }
                .form-group input:focus, .form-group textarea:focus {
                    border-color: #0f4c81; box-shadow: 0 0 0 3px rgba(15,76,129,0.12);
                }
                .form-group textarea { height: 220px; min-height: 160px; resize: vertical; line-height: 1.5; }
                .form-btns { display: flex; gap: 10px; margin-top: 8px; }
                .btn-save { background: #0f4c81; color: #fff; flex: 2; border: none; padding: 9px; border-radius: 8px; cursor: pointer; font-weight: 700; }
                .btn-save:hover { background: #0b3f6d; }
                .btn-cancel { background: #e2e8f0; color: #334155; flex: 1; border: none; padding: 9px; border-radius: 8px; cursor: pointer; }
                .hidden { display: none !important; }
                .empty-tip { text-align: center; font-size: 11px; color: #999; padding: 20px; }
                .status-tip { min-height: 16px; color: #5a7d9a; font-size: 11px; text-align: center; }
            </style>

            <div class="header" id="p-header">
                <h2>PROMPT PRO v3.5</h2>
                <div class="top-btns">
                    <button id="p-export" type="button">导出</button>
                    <button id="p-import" type="button">导入</button>
                    <input type="file" id="p-file-input" class="hidden" accept=".json">
                </div>
            </div>

            <div class="main-content">
                <div class="nav-row">
                    <div class="tabs-container" id="p-tabs"></div>
                    <button class="add-cat-btn" id="p-add-cat" type="button">+</button>
                </div>
                <button class="add-prompt-trigger" id="p-add-prompt" type="button">+ 在 [<span id="p-target-cat">全部</span>] 下添加提示词</button>
                <div class="grid" id="p-grid"></div>
                <div class="status-tip" id="p-status"></div>
            </div>

            <div class="modal-overlay" id="p-modal">
                <div class="form-group">
                    <h3 id="p-modal-title" style="margin:0; font-size:14px; color:#0f4c81;">详情/编辑</h3>
                    <input type="text" id="p-in-cat" placeholder="分类名称" maxlength="80">
                    <input type="text" id="p-in-title" placeholder="标题" maxlength="120">
                    <textarea id="p-in-content" placeholder="提示词私密正文..." maxlength="20000"></textarea>
                    <div class="form-btns">
                        <button class="btn-cancel" id="p-cancel" type="button">取消</button>
                        <button class="btn-save" id="p-save" type="button">保存</button>
                    </div>
                    <button id="p-del" type="button" style="background:#fff1f2; border:1px solid #fecdd3; color:#be123c; font-size:11px; margin-top:15px; cursor:pointer; border-radius:8px; padding:8px;">删除该条目</button>
                </div>
            </div>
        `;

        document.body.appendChild(container);
        panelElement = root;
        shadow.appendChild(root);

        initDraggable(root, shadow.getElementById('p-header'));
        setupPanelLogic(shadow);
    }

    function setupPanelLogic(shadow) {
        const refreshUI = () => {
            renderTabs(shadow);
            renderGrid(shadow);
        };

        const closeModal = () => {
            editingIdx = -1;
            shadow.getElementById('p-modal').classList.remove('active');
            panelElement.classList.remove('p-force-open');
            clearForm(shadow);
        };

        shadow.getElementById('p-add-cat').onclick = () => {
            const name = prompt("请输入新分类名称：");
            const cat = safeText(name, 80);
            if (cat) {
                currentCat = cat;
                refreshUI();
            }
        };

        shadow.getElementById('p-add-prompt').onclick = () => {
            editingIdx = -1;
            shadow.getElementById('p-modal-title').textContent = "新增提示词";
            shadow.getElementById('p-in-cat').value = currentCat === "全部" ? "" : currentCat;
            shadow.getElementById('p-in-title').value = "";
            shadow.getElementById('p-in-content').value = "";
            shadow.getElementById('p-del').classList.add('hidden');
            panelElement.classList.add('p-force-open');
            keepPanelInViewport(panelElement);
            shadow.getElementById('p-modal').classList.add('active');
        };

        shadow.getElementById('p-save').onclick = () => {
            const cat = safeText(shadow.getElementById('p-in-cat').value, 80);
            const title = safeText(shadow.getElementById('p-in-title').value, 120);
            const content = safeText(shadow.getElementById('p-in-content').value, MAX_FIELD_LENGTH);
            if (!cat || !title || !content) {
                showStatus(shadow, "分类、标题和正文都需要填写");
                return;
            }

            if (editingIdx > -1 && allPrompts[editingIdx]) allPrompts[editingIdx] = { cat, title, content };
            else allPrompts.push({ cat, title, content });

            savePrompts(allPrompts, (ok, storageArea) => {
                currentCat = cat;
                closeModal();
                refreshUI();
                showStatus(shadow, ok ? `已保存并${storageArea === "sync" ? "同步" : "本地备份"}` : "保存失败");
            });
        };

        shadow.getElementById('p-del').onclick = () => {
            if (editingIdx < 0 || !allPrompts[editingIdx]) return;
            if (confirm("确定删除吗？")) {
                allPrompts.splice(editingIdx, 1);
                savePrompts(allPrompts, (ok, storageArea) => {
                    closeModal();
                    refreshUI();
                    showStatus(shadow, ok ? `已删除并${storageArea === "sync" ? "同步" : "本地备份"}` : "删除失败");
                });
            }
        };

        shadow.getElementById('p-cancel').onclick = closeModal;

        shadow.getElementById('p-export').onclick = () => {
            const blob = new Blob([JSON.stringify(allPrompts, null, 2)], { type: "application/json" });
            const url = URL.createObjectURL(blob);
            const a = document.createElement("a");
            a.href = url;
            a.download = `prompts_backup_${Date.now()}.json`;
            a.click();
            URL.revokeObjectURL(url);
        };

        shadow.getElementById('p-import').onclick = () => shadow.getElementById('p-file-input').click();
        shadow.getElementById('p-file-input').onchange = (e) => {
            const file = e.target.files && e.target.files[0];
            if (!file) return;

            const reader = new FileReader();
            reader.onload = (ev) => {
                try {
                    const imported = JSON.parse(ev.target.result);
                    const normalized = normalizePromptList(imported, []);
                    if (!normalized.length && Array.isArray(imported) && imported.length) {
                        alert("导入文件没有有效提示词");
                        return;
                    }
                    allPrompts = normalized;
                    currentCat = "全部";
                    savePrompts(allPrompts, (ok, storageArea) => {
                        refreshUI();
                        showStatus(shadow, ok ? `已导入 ${allPrompts.length} 条并${storageArea === "sync" ? "同步" : "本地备份"}` : "导入失败");
                    });
                } catch (err) {
                    alert("文件解析失败，请选择合法的 JSON 文件");
                } finally {
                    e.target.value = "";
                }
            };
            reader.readAsText(file);
        };

        chrome.runtime.onMessage.addListener((m) => {
            if (m.action === "TOGGLE_PANEL") {
                const s = panelElement.style.display;
                panelElement.style.display = (s === 'none' || s === '') ? 'flex' : 'none';
            }
        });

        chrome.storage.onChanged.addListener((changes, areaName) => {
            if (areaName !== activeStorageArea || !changes[STORAGE_KEY]) return;
            allPrompts = normalizePromptList(changes[STORAGE_KEY].newValue, DEFAULT_PROMPTS);
            if (currentCat !== "全部" && !allPrompts.some(p => p.cat === currentCat)) {
                currentCat = "全部";
            }
            refreshUI();
            showStatus(shadow, areaName === "sync" ? "同步已更新" : "本地数据已更新");
        });

        shadow.host.addEventListener('p-insert', (e) => insertAction(e.detail));
        shadow.host.addEventListener('p-copy', (e) => {
            navigator.clipboard.writeText(e.detail).then(() => {
                showStatus(shadow, "已复制");
            }).catch(() => {
                showStatus(shadow, "复制失败，请手动选择内容");
            });
        });
        shadow.host.addEventListener('p-edit', (e) => {
            editingIdx = e.detail;
            const p = allPrompts[editingIdx];
            if (!p) return;
            shadow.getElementById('p-modal-title').textContent = "详情/编辑";
            shadow.getElementById('p-in-cat').value = p.cat;
            shadow.getElementById('p-in-title').value = p.title;
            shadow.getElementById('p-in-content').value = p.content;
            shadow.getElementById('p-del').classList.remove('hidden');
            panelElement.classList.add('p-force-open');
            keepPanelInViewport(panelElement);
            shadow.getElementById('p-modal').classList.add('active');
        });

        refreshUI();
    }

    function renderTabs(shadow) {
        const cats = ["全部", ...new Set(allPrompts.map(p => p.cat).filter(Boolean))];
        if (currentCat !== "全部" && !cats.includes(currentCat)) cats.push(currentCat);

        const container = shadow.getElementById('p-tabs');
        container.textContent = "";

        cats.forEach((cat) => {
            const tab = document.createElement('button');
            tab.type = "button";
            tab.className = `tab${cat === currentCat ? ' active' : ''}`;
            tab.dataset.cat = cat;
            tab.textContent = cat;
            tab.onclick = () => {
                currentCat = cat;
                renderTabs(shadow);
                renderGrid(shadow);
            };
            container.appendChild(tab);
        });

        shadow.getElementById('p-target-cat').textContent = currentCat;
    }

    function renderGrid(shadow) {
        const grid = shadow.getElementById('p-grid');
        const filtered = currentCat === "全部" ? allPrompts : allPrompts.filter(p => p.cat === currentCat);
        grid.textContent = "";

        if (filtered.length === 0) {
            const emptyTip = document.createElement('div');
            emptyTip.className = "empty-tip";
            emptyTip.textContent = "当前分类暂无提示词";
            grid.appendChild(emptyTip);
            return;
        }

        filtered.forEach((p) => {
            const idx = allPrompts.indexOf(p);
            const card = document.createElement('div');
            card.className = 'card';

            const title = document.createElement('div');
            title.className = 'card-title';
            title.textContent = p.title;

            const actions = document.createElement('div');
            actions.className = 'card-actions';

            const copyBtn = document.createElement('span');
            copyBtn.className = 'action-icon btn-copy';
            copyBtn.title = "复制内容";
            copyBtn.textContent = "复制";

            const editBtn = document.createElement('span');
            editBtn.className = 'action-icon btn-edit';
            editBtn.title = "编辑内容";
            editBtn.textContent = "编辑";

            actions.append(copyBtn, editBtn);
            card.append(title, actions);

            card.onclick = (e) => {
                const path = e.composedPath();
                const isCopy = path.some(el => el.classList && el.classList.contains('btn-copy'));
                const isEdit = path.some(el => el.classList && el.classList.contains('btn-edit'));

                if (isCopy) {
                    shadow.host.dispatchEvent(new CustomEvent('p-copy', { detail: p.content }));
                } else if (isEdit) {
                    shadow.host.dispatchEvent(new CustomEvent('p-edit', { detail: idx }));
                } else {
                    shadow.host.dispatchEvent(new CustomEvent('p-insert', { detail: p.content }));
                }
            };
            grid.appendChild(card);
        });
    }

    function insertAction(text) {
        const target = isEditableTarget(lastActiveInput) ? lastActiveInput : document.activeElement;
        if (!isEditableTarget(target)) return;

        if (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA') {
            const start = target.selectionStart || 0;
            const end = target.selectionEnd || start;
            const valueSetter = Object.getOwnPropertyDescriptor(target.constructor.prototype, 'value')?.set;
            const nextValue = target.value.substring(0, start) + text + target.value.substring(end);

            if (valueSetter) valueSetter.call(target, nextValue);
            else target.value = nextValue;

            target.selectionStart = target.selectionEnd = start + text.length;
            target.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertText', data: text }));
            target.dispatchEvent(new Event('change', { bubbles: true }));
            target.focus();
        } else if (target.isContentEditable) {
            target.focus();
            document.execCommand('insertText', false, text);
            target.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertText', data: text }));
        }
    }

    function initDraggable(el, header) {
        let x1 = 0, y1 = 0, x2 = 0, y2 = 0;
        header.onmousedown = (e) => {
            x2 = e.clientX; y2 = e.clientY;
            document.onmouseup = () => {
                document.onmouseup = null;
                document.onmousemove = null;
            };
            document.onmousemove = (moveEvent) => {
                x1 = x2 - moveEvent.clientX;
                y1 = y2 - moveEvent.clientY;
                x2 = moveEvent.clientX;
                y2 = moveEvent.clientY;
                el.style.top = (el.offsetTop - y1) + "px";
                el.style.left = (el.offsetLeft - x1) + "px";
                el.style.right = 'auto';
            };
        };
    }

    function keepPanelInViewport(el) {
        requestAnimationFrame(() => {
            const rect = el.getBoundingClientRect();
            const margin = 16;
            if (rect.bottom > window.innerHeight - margin) {
                el.style.top = Math.max(margin, window.innerHeight - rect.height - margin) + "px";
            }
            if (rect.top < margin) {
                el.style.top = margin + "px";
            }
        });
    }

    function loadPrompts(done) {
        chrome.storage.sync.get([STORAGE_KEY], (syncRes) => {
            const syncError = chrome.runtime.lastError;
            const syncedPrompts = normalizePromptList(syncRes && syncRes[STORAGE_KEY], []);

            if (!syncError && syncedPrompts.length) {
                activeStorageArea = "sync";
                chrome.storage.local.set({ [STORAGE_KEY]: syncedPrompts });
                done(syncedPrompts);
                return;
            }

            chrome.storage.local.get([STORAGE_KEY], (localRes) => {
                const localPrompts = normalizePromptList(localRes && localRes[STORAGE_KEY], []);
                const prompts = localPrompts.length ? localPrompts : DEFAULT_PROMPTS.slice();

                if (!syncError) {
                    activeStorageArea = "sync";
                    chrome.storage.sync.set({ [STORAGE_KEY]: prompts }, () => {
                        if (chrome.runtime.lastError) activeStorageArea = "local";
                    });
                } else {
                    activeStorageArea = "local";
                }

                done(prompts);
            });
        });
    }

    function savePrompts(prompts, done) {
        const normalized = normalizePromptList(prompts, []);

        chrome.storage.sync.set({ [STORAGE_KEY]: normalized }, () => {
            if (!chrome.runtime.lastError) {
                activeStorageArea = "sync";
                chrome.storage.local.set({ [STORAGE_KEY]: normalized });
                done(true, "sync");
                return;
            }

            chrome.storage.local.set({ [STORAGE_KEY]: normalized }, () => {
                const ok = !chrome.runtime.lastError;
                activeStorageArea = "local";
                done(ok, "local");
            });
        });
    }

    function normalizePromptList(value, fallback) {
        if (!Array.isArray(value)) return fallback.slice();

        return value.map((item) => {
            if (!item || typeof item !== 'object') return null;
            const cat = safeText(item.cat, 80);
            const title = safeText(item.title, 120);
            const content = safeText(item.content, MAX_FIELD_LENGTH);
            if (!cat || !title || !content) return null;
            return { cat, title, content };
        }).filter(Boolean);
    }

    function safeText(value, maxLength) {
        if (typeof value !== 'string') return "";
        return value.trim().slice(0, maxLength);
    }

    function clearForm(shadow) {
        shadow.getElementById('p-in-cat').value = "";
        shadow.getElementById('p-in-title').value = "";
        shadow.getElementById('p-in-content').value = "";
        shadow.getElementById('p-del').classList.add('hidden');
    }

    function showStatus(shadow, text) {
        const status = shadow.getElementById('p-status');
        status.textContent = text;
        clearTimeout(showStatus.timer);
        showStatus.timer = setTimeout(() => {
            status.textContent = "";
        }, 1800);
    }

    function isEditableTarget(el) {
        return !!el && (
            el.tagName === 'INPUT' ||
            el.tagName === 'TEXTAREA' ||
            el.isContentEditable
        );
    }

    function isPanelNode(el) {
        return !!el && el.getRootNode && el.getRootNode().host?.id === 'prompt-master-root';
    }
})();
