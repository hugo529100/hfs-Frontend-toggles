// main.js - Tile Size 按鈕放在 breadcrumb 上方一行（同 refresh 按鈕）
// 單擊：list(0) ▤ ↔ 服務器默認 ▦；tile6 狀態下單擊 → 服務器默認 ▦
// 雙擊：直接跳到 tile6 ▣
// 圖標規則：0 → ▤ ；1-5 → ▦ ；6-10 → ▣
// 服務器默認值來源：config.serverTileSize（後端 exports.init 從 config.yaml 嗅探）
'use strict'; {
    const config = HFS.getPluginConfig()
    const h = HFS.h

    // ============================================================
    // 0. 工具列按鈕尺寸：動態對齊 #breadcrumb-parent
    //    量測麵包屑返回鍵的實際外框（含 border），把寬、高、圖示字級
    //    寫入 CSS 變數；style.css 的 #refreshButton / #refreshListButton /
    //    #tileSizeButton 以 var() 套用，因此縮放視窗、換主題、字型載入
    //    或返回鍵被隱藏/顯示時都能自動跟上。
    // ============================================================
    const BTN_SIZE_VARS = {
        width: '--frontend-toggles-btn-width',
        height: '--frontend-toggles-btn-height',
        font: '--frontend-toggles-btn-font-size'
    }

    // 最後一次量到的尺寸；返回鍵被隱藏（display:none）時沿用，
    // 避免按鈕突然跳回後備尺寸。
    let lastBreadcrumbButtonSize = null
    let breadcrumbSizeObserver = null
    let breadcrumbSizeObserverTarget = null
    let breadcrumbSizeRaf = null

    // 量測元素 border-box 的版面尺寸（content + padding + border）。
    // 使用 computed style 可避免 CSS zoom / transform 讓尺寸被放大一次；
    // 若主題讓元素成為 display:inline（computed width/height 為 auto），
    // 才退回 getBoundingClientRect 並除以目前的 root zoom。
    const measureLayoutBox = (el) => {
        if (!el || !el.isConnected) return null

        const cs = window.getComputedStyle(el)
        if (cs.display === 'none' || cs.visibility === 'hidden') return null

        const rect = el.getBoundingClientRect()
        if (!(rect.width > 0) || !(rect.height > 0)) return null

        const px = v => parseFloat(v) || 0
        let width = parseFloat(cs.width)
        let height = parseFloat(cs.height)

        if (isFinite(width) && isFinite(height)) {
            if (cs.boxSizing !== 'border-box') {
                width += px(cs.paddingLeft) + px(cs.paddingRight)
                    + px(cs.borderLeftWidth) + px(cs.borderRightWidth)
                height += px(cs.paddingTop) + px(cs.paddingBottom)
                    + px(cs.borderTopWidth) + px(cs.borderBottomWidth)
            }
        } else {
            const rootZoom = parseFloat(window.getComputedStyle(document.documentElement).zoom)
            const zoom = rootZoom > 0 && isFinite(rootZoom) ? rootZoom : 1
            width = rect.width / zoom
            height = rect.height / zoom
        }

        if (!(width > 0) || !(height > 0)) return null
        return { width, height, cs }
    }

    const measureBreadcrumbButton = () => {
        const ref = document.getElementById('breadcrumb-parent')
        const box = measureLayoutBox(ref)
        if (!box) return null

        // 圖示字級跟隨麵包屑圖示（通常 1.2em），但不得高過按鈕，
        // 避免小螢幕放大字級時圖示溢出。
        const icon = ref.querySelector('.icon')
        const iconFontSize = parseFloat(window.getComputedStyle(icon || ref).fontSize) || 14
        const font = Math.max(10, Math.min(iconFontSize, box.height * 0.62))

        return { width: box.width, height: box.height, font }
    }

    const applyToolbarButtonSize = () => {
        const measured = measureBreadcrumbButton()
        if (measured) lastBreadcrumbButtonSize = measured

        const size = lastBreadcrumbButtonSize
        if (!size) return

        const width = size.width.toFixed(3) + 'px'
        const height = size.height.toFixed(3) + 'px'
        const font = size.font.toFixed(3) + 'px'
        const rootStyle = document.documentElement.style

        // 只在值有變動時寫入，避免 ResizeObserver 反覆觸發多餘的樣式重算
        if (rootStyle.getPropertyValue(BTN_SIZE_VARS.width) !== width) {
            rootStyle.setProperty(BTN_SIZE_VARS.width, width)
        }
        if (rootStyle.getPropertyValue(BTN_SIZE_VARS.height) !== height) {
            rootStyle.setProperty(BTN_SIZE_VARS.height, height)
        }
        if (rootStyle.getPropertyValue(BTN_SIZE_VARS.font) !== font) {
            rootStyle.setProperty(BTN_SIZE_VARS.font, font)
        }
    }

    const scheduleToolbarButtonSize = () => {
        if (breadcrumbSizeRaf) return
        breadcrumbSizeRaf = requestAnimationFrame(() => {
            breadcrumbSizeRaf = null
            applyToolbarButtonSize()
        })
    }

    // 麵包屑換頁時節點可能被替換，重新掛上 ResizeObserver
    const watchBreadcrumbButton = () => {
        const ref = document.getElementById('breadcrumb-parent')

        if (breadcrumbSizeObserver && breadcrumbSizeObserverTarget === ref) {
            scheduleToolbarButtonSize()
            return
        }

        if (breadcrumbSizeObserver) {
            breadcrumbSizeObserver.disconnect()
            breadcrumbSizeObserver = null
        }

        breadcrumbSizeObserverTarget = ref
        if (ref && typeof ResizeObserver === 'function') {
            breadcrumbSizeObserver = new ResizeObserver(scheduleToolbarButtonSize)
            breadcrumbSizeObserver.observe(ref)
        }

        scheduleToolbarButtonSize()
    }

    const onWindowResize = () => scheduleToolbarButtonSize()
    window.addEventListener('resize', onWindowResize)
    window.addEventListener('orientationchange', onWindowResize)

    HFS.onEvent('afterBreadcrumbs', () => {
        watchBreadcrumbButton()
        // 等按鈕插入、主題與字型套用完成後再量一次
        setTimeout(watchBreadcrumbButton, 50)
        setTimeout(watchBreadcrumbButton, 300)
        setTimeout(watchBreadcrumbButton, 1000)
    })

    HFS.watchState('list', () => {
        watchBreadcrumbButton()
        setTimeout(watchBreadcrumbButton, 100)
    }, false)

    if (document.fonts && document.fonts.ready) {
        document.fonts.ready.then(scheduleToolbarButtonSize).catch(() => {})
    }

    setTimeout(watchBreadcrumbButton, 0)

    // ============================================================
    // 1. 原有功能：隱藏按鈕
    // ============================================================
    const applyStyle = (selector, hide) => {
        const el = document.querySelector(selector)
        if (!el) return
        el.style.display = hide ? 'none' : ''
    }

    const updateUI = () => {
        // 先量測再套用隱藏：若使用者隱藏了返回鍵，仍能沿用它的尺寸
        applyToolbarButtonSize()
        applyStyle('.breadcrumb:nth-of-type(2)', config.hideHomeBtn)
        applyStyle('.breadcrumb:nth-of-type(1)', config.hideBackBtn)
        applyStyle('#zip-button', config.hideZipBtn)
        applyStyle('#select-button', config.hideSelectBtn)
        applyStyle('#search-button', config.hideSearchBtn)
    }

    HFS.watchState('list', updateUI, true)

    // ============================================================
    // 2. 按鈕排序功能（完全遵循 buttonOrder）
    // ============================================================
    let isReordering = false
    let reorderTimeout = null
    let menuBarObserver = null
    let menuBarObserverRetries = 0
    const MAX_OBSERVER_RETRIES = 10

    const reorderButtons = () => {
        if (!config.buttonOrderEnabled) return
        if (isReordering) return
        isReordering = true

        try {
            const menuBar = document.getElementById('menu-bar')
            if (!menuBar) {
                isReordering = false
                return
            }

            const orderStr = config.buttonOrder || `collapse-toggle-btn
login-button
user-button
select-button
upload-button
search-button
zip-button
menu-bar-fullscreen-btn
options-button
hfs-sync-button
menu-bar-qp-btn
menu-bar-notes-btn
menu-bar-walkie-btn`
            
            let orderList = orderStr.split('\n')
                .map(id => id.trim())
                .filter(id => id && id.length > 0)

            const buttons = Array.from(menuBar.children)
            
            if (buttons.length < 2) {
                isReordering = false
                return
            }

            let needsReorder = false
            const currentOrder = buttons.map(el => el.id || el.className)
            
            for (let i = 0; i < Math.min(orderList.length, currentOrder.length); i++) {
                const expectedId = orderList[i]
                const currentId = currentOrder[i]
                const cleanCurrentId = currentId.replace('menu-bar-', '')
                const cleanExpectedId = expectedId.replace('menu-bar-', '')
                if (cleanCurrentId !== cleanExpectedId) {
                    needsReorder = true
                    break
                }
            }

            if (!needsReorder) {
                isReordering = false
                return
            }

            const orderedButtons = []
            const remainingButtons = []

            orderList.forEach(id => {
                const btn = buttons.find(el => {
                    if (el.id === id) return true
                    if (el.classList) {
                        if (el.classList.contains(id)) return true
                        if (id.startsWith('menu-bar-') && el.classList.contains(id)) return true
                        if (id === 'hfs-sync-button' && el.classList.contains('hfs-sync-button')) return true
                    }
                    if (id === 'collapse-toggle-btn' && el.id === 'collapse-toggle-btn') return true
                    return false
                })
                if (btn && !orderedButtons.includes(btn)) {
                    orderedButtons.push(btn)
                }
            })

            buttons.forEach(btn => {
                if (!orderedButtons.includes(btn)) {
                    remainingButtons.push(btn)
                }
            })

            const allButtons = [...orderedButtons, ...remainingButtons]
            if (allButtons.length !== buttons.length) {
                isReordering = false
                return
            }

            const fragment = document.createDocumentFragment()
            allButtons.forEach(btn => {
                fragment.appendChild(btn)
            })
            menuBar.appendChild(fragment)
            
        } catch (error) {
            // 靜默處理錯誤
        } finally {
            setTimeout(() => {
                isReordering = false
            }, 200)
        }
    }

    const scheduleReorder = () => {
        if (reorderTimeout) {
            cancelAnimationFrame(reorderTimeout)
        }
        reorderTimeout = requestAnimationFrame(() => {
            reorderButtons()
            reorderTimeout = null
        })
    }

    // ============================================================
    // 3. 監聽事件（排序）
    // ============================================================
    HFS.onEvent('afterBreadcrumbs', () => {
        setTimeout(() => {
            scheduleReorder()
            setTimeout(applyCollapseState, 100)
        }, 150)
    })

    const setupMenuBarObserver = () => {
        if (menuBarObserverRetries >= MAX_OBSERVER_RETRIES) {
            return
        }

        const menuBar = document.getElementById('menu-bar')
        if (!menuBar) {
            menuBarObserverRetries++
            setTimeout(setupMenuBarObserver, 200)
            return
        }

        menuBarObserverRetries = 0

        if (menuBarObserver) {
            menuBarObserver.disconnect()
            menuBarObserver = null
        }

        let observerTriggered = false

        menuBarObserver = new MutationObserver((mutations) => {
            let shouldReorder = false
            for (const mutation of mutations) {
                if (mutation.type === 'childList') {
                    if (mutation.addedNodes.length > 0 || mutation.removedNodes.length > 0) {
                        shouldReorder = true
                        break
                    }
                }
            }
            
            if (shouldReorder && !observerTriggered) {
                observerTriggered = true
                scheduleReorder()
                setTimeout(applyCollapseState, 200)
                setTimeout(() => {
                    observerTriggered = false
                }, 300)
            }
        })

        menuBarObserver.observe(menuBar, { 
            childList: true, 
            subtree: false,
            attributes: false
        })
    }

    setTimeout(setupMenuBarObserver, 100)

    HFS.onEvent('configChanged', () => {
        setTimeout(() => {
            scheduleReorder()
            setTimeout(applyCollapseState, 200)
        }, 200)
    })

    // ============================================================
    // 4. 新增功能：Tile Size 快速切換（放在 breadcrumb 上方一行）
    //    單擊：list(0) ▤ ↔ 服務器默認 ▦；tile6 狀態下單擊 → 服務器默認 ▦
    //    雙擊：直接跳到 tile6 ▣
    //    圖標規則：0 → ▤ ；1-5 → ▦ ；6-10 → ▣
    //    服務器默認值來源：config.serverTileSize（後端 exports.init 從 config.yaml 嗅探）
    // ============================================================
    let tileSizeClickTimer = null
    let currentTileSize = null // 當前實際 tile_size 數值

    // 服務器默認值（來自後端 config.yaml 嗅探），只在初始化時確定一次
    const SERVER_DEFAULT_TILE_SIZE = (() => {
        try {
            const v = config.serverTileSize
            if (typeof v === 'number' && v > 0) return v
            if (typeof v === 'string') {
                const parsed = parseInt(v)
                if (!isNaN(parsed) && parsed > 0) return parsed
            }
        } catch (e) {}
        // 嗅探失敗時退回 2
        return 2
    })()

    // 按實際 tile_size 數值回傳圖標
    const getTileSizeIconByValue = (value) => {
        if (value === 0) return '▤'
        if (typeof value === 'number' && value >= 1 && value <= 5) return '▦'
        if (typeof value === 'number' && value >= 6) return '▣'
        return '▦'
    }

    const getTileSizeIcon = () => {
        if (currentTileSize === null || currentTileSize === undefined) return '▦'
        return getTileSizeIconByValue(currentTileSize)
    }

    const updateTileSizeButtonIcon = () => {
        const btn = document.getElementById('tileSizeButton')
        if (!btn) return
        const iconSpan = btn.querySelector('span[aria-hidden="true"]')
        if (iconSpan) iconSpan.textContent = getTileSizeIcon()
    }

    const applyTileSize = (size) => {
        try {
            if (HFS.state) HFS.state.tile_size = size
            currentTileSize = size
        } catch (e) {}
    }

    // 依模式設定 tile size，並記錄數值
    const setTileMode = (mode) => {
        let size
        if (mode === 'list') {
            size = 0
        } else if (mode === 'tile6') {
            size = 6
        } else {
            size = SERVER_DEFAULT_TILE_SIZE
        }
        applyTileSize(size)
        updateTileSizeButtonIcon()
    }

    // 單擊：
    //   list(0) → 服務器默認
    //   tile6(>=6) → 服務器默認
    //   其它(1-5 默認) → list
    const handleTileSizeClick = () => {
        if (tileSizeClickTimer) {
            // 已經在等待雙擊，這次當作雙擊處理
            clearTimeout(tileSizeClickTimer)
            tileSizeClickTimer = null
            setTileMode('tile6')
            return
        }
        tileSizeClickTimer = setTimeout(() => {
            tileSizeClickTimer = null
            if (currentTileSize === 0) {
                // list → 服務器默認
                setTileMode('default')
            } else if (typeof currentTileSize === 'number' && currentTileSize >= 6) {
                // tile6 → 服務器默認（而非回到用戶手動設置的 tile7）
                setTileMode('default')
            } else {
                // 默認(1-5) → list
                setTileMode('list')
            }
        }, 250)
    }

    // 雙擊：直接跳到 tile6
    const handleTileSizeDblClick = () => {
        if (tileSizeClickTimer) {
            clearTimeout(tileSizeClickTimer)
            tileSizeClickTimer = null
        }
        setTileMode('tile6')
    }

    const initTileSizeMode = () => {
        try {
            const v = HFS.state && HFS.state.tile_size
            if (typeof v === 'number') {
                currentTileSize = v
            } else {
                currentTileSize = null
            }
        } catch (e) {
            currentTileSize = null
        }
        updateTileSizeButtonIcon()
    }

    // 監聽 tile_size 變化，保持圖標同步
    HFS.watchState('tile_size', (value) => {
        if (typeof value === 'number') {
            currentTileSize = value
        } else {
            currentTileSize = null
        }
        updateTileSizeButtonIcon()
    })

    // 在 breadcrumb 上方一行插入 tile size 按鈕
    if (config.enableTileSizeBtn) {
        HFS.onEvent('afterBreadcrumbs', () => {
            setTimeout(() => {
                const parent = document.querySelector('#breadcrumb-parent')
                if (!parent) return

                // 找到或建立 refresh-container（與 refresh 按鈕共用同一行）
                let container = parent.parentNode.querySelector('.refresh-container')
                if (!container) {
                    container = document.createElement('div')
                    container.className = 'refresh-container'
                    parent.parentNode.insertBefore(container, parent)
                }

                if (document.getElementById('tileSizeButton')) {
                    initTileSizeMode()
                    return
                }

                const btn = document.createElement('button')
                btn.id = 'tileSizeButton'
                btn.title = 'Toggle tile size (click: list/default, double-click: tile 6)'
                btn.innerHTML = '<span aria-hidden="true">' + getTileSizeIcon() + '</span>'

                btn.addEventListener('click', handleTileSizeClick)
                btn.addEventListener('dblclick', handleTileSizeDblClick)

                container.appendChild(btn)
                initTileSizeMode()
            }, 0)
        })
    }

    // ============================================================
    // 5. 原有功能：刷新按鈕
    // ============================================================
    if (config.enableRefreshBtn || config.enableRefreshListBtn) {
        HFS.onEvent('afterBreadcrumbs', () => {
            setTimeout(() => {
                const parent = document.querySelector('#breadcrumb-parent')
                if (parent) {
                    let container = parent.parentNode.querySelector('.refresh-container')
                    if (!container) {
                        container = document.createElement('div')
                        container.className = 'refresh-container'
                        parent.parentNode.insertBefore(container, parent)
                    }

                    if (config.enableRefreshBtn && !document.getElementById('refreshButton')) {
                        const refreshPageBtn = document.createElement('button')
                        refreshPageBtn.id = 'refreshButton'
                        refreshPageBtn.title = 'Refresh page'
                        refreshPageBtn.innerHTML = '<span aria-hidden="true">▲</span>'
                        refreshPageBtn.addEventListener('click', () => location.reload(true))
                        container.appendChild(refreshPageBtn)
                    }

                    if (config.enableRefreshListBtn && !document.getElementById('refreshListButton')) {
                        const refreshListBtn = document.createElement('button')
                        refreshListBtn.id = 'refreshListButton'
                        refreshListBtn.title = 'Refresh list'
                        refreshListBtn.innerHTML = '<span aria-hidden="true">↺</span>'
                        refreshListBtn.addEventListener('click', () => HFS.reloadList())
                        container.appendChild(refreshListBtn)
                    }
                }
            }, 0)
        })
    }

    // ============================================================
    // 6. 原有功能：全屏按鈕
    // ============================================================
    let isFullscreen = false
    let fullscreenChangeHandler = null

    // 預覽視窗全屏按鈕的 observer，提升到模組層級以便 beforeUnload 清理
    let previewObserver = null
    let previewSizeObserver = null
    let previewSizeRaf = null
    let onPreviewWindowResize = null

    const toggleFullscreen = () => {
        const el = document.documentElement
        
        if (!isFullscreen) {
            el.requestFullscreen?.()
                .then(() => {
                    isFullscreen = true
                    
                    if (fullscreenChangeHandler) {
                        document.removeEventListener('fullscreenchange', fullscreenChangeHandler)
                    }
                    
                    fullscreenChangeHandler = () => {
                        if (!document.fullscreenElement) {
                            el.requestFullscreen?.().catch(() => {
                                isFullscreen = false
                            })
                        }
                    }
                    
                    document.addEventListener('fullscreenchange', fullscreenChangeHandler)
                })
                .catch(err => {
                    HFS.toast("Enter fullscreen failed: " + err, 'error')
                })
        } else {
            if (fullscreenChangeHandler) {
                document.removeEventListener('fullscreenchange', fullscreenChangeHandler)
                fullscreenChangeHandler = null
            }
            
            document.exitFullscreen?.()
            isFullscreen = false
        }
    }

    let menuBarButtonsAdded = false

    HFS.onEvent('appendMenuBar', () => {
        if (menuBarButtonsAdded) {
            return []
        }
        menuBarButtonsAdded = true

        const buttons = []
        
        if (config.enablePageRefreshBtn) {
            buttons.push(
                h('button', {
                    className: 'menu-bar-refresh-btn',
                    onClick: () => location.reload(true),
                    title: 'Refresh Page'
                }, [
                    h('span', { 'aria-hidden': 'true' }, '▲'),
                    h('span', { className: 'btn-label' }, 'Refresh')
                ])
            )
        }
        
        if (config.enableFullscreenBtn) {
            buttons.push(
                h('button', {
                    className: 'menu-bar-fullscreen-btn',
                    onClick: toggleFullscreen,
                    title: 'Toggle Fullscreen'
                }, [
                    h('span', { 'aria-hidden': 'true' }, '⛶'),
                    h('span', { className: 'btn-label' }, 'Full')
                ])
            )
        }
        
        // ★★★ 在 appendMenuBar 事件中創建 collapse-toggle-btn（參照 FullscreenBtn）★★★
        setTimeout(() => {
            createCollapseToggleButton()
            scheduleReorder()
            setTimeout(applyCollapseState, 200)
        }, 300)
        
        return buttons
    })

    if (config.enableFullscreenBtn) {
        // ---- 預覽列全屏按鈕：動態對齊旁邊的 Menu 按鈕（.fa-menu） ----
        const PREVIEW_BTN_SIZE_VARS = {
            width: '--frontend-toggles-preview-btn-width',
            height: '--frontend-toggles-preview-btn-height',
            font: '--frontend-toggles-preview-btn-font-size',
            marginTop: '--frontend-toggles-preview-btn-margin-top',
            radius: '--frontend-toggles-preview-btn-radius'
        }

        let lastPreviewButtonSize = null
        let previewSizeObserverTarget = null

        const getPreviewMenuButton = () => {
            const icon = document.querySelector('.file-show .bar .controls .icon.fa-menu')
            return icon ? icon.closest('button') : null
        }

        const measurePreviewButton = () => {
            // 只在我們的全屏按鈕存在時才需要對齊
            if (!document.querySelector('.preview-controls-fullscreen-btn')) return null

            const ref = getPreviewMenuButton()
            const box = measureLayoutBox(ref)
            if (!box) return null

            // 字級跟隨 Menu 按鈕內的圖示，圖示大小才不會忽大忽小
            const icon = ref.querySelector('.icon')
            const iconFontSize = parseFloat(window.getComputedStyle(icon || ref).fontSize) || 10.8
            const font = Math.max(8, Math.min(iconFontSize, box.height * 0.68))

            // Menu 按鈕有 margin-top（此主題為 2px），一併複製才能垂直對齊
            const marginTop = parseFloat(box.cs.marginTop) || 0
            // 圓角也複製，避免字級不同導致 .3em 圓角看起來不一致
            const radius = box.cs.borderTopLeftRadius || '3.24px'

            return { width: box.width, height: box.height, font, marginTop, radius }
        }

        const applyPreviewButtonSize = () => {
            const measured = measurePreviewButton()
            if (measured) lastPreviewButtonSize = measured

            const size = lastPreviewButtonSize
            if (!size) return

            const width = size.width.toFixed(3) + 'px'
            const height = size.height.toFixed(3) + 'px'
            const font = size.font.toFixed(3) + 'px'
            const marginTop = size.marginTop.toFixed(3) + 'px'
            const radius = size.radius || '3.24px'
            const rootStyle = document.documentElement.style

            if (rootStyle.getPropertyValue(PREVIEW_BTN_SIZE_VARS.width) !== width) {
                rootStyle.setProperty(PREVIEW_BTN_SIZE_VARS.width, width)
            }
            if (rootStyle.getPropertyValue(PREVIEW_BTN_SIZE_VARS.height) !== height) {
                rootStyle.setProperty(PREVIEW_BTN_SIZE_VARS.height, height)
            }
            if (rootStyle.getPropertyValue(PREVIEW_BTN_SIZE_VARS.font) !== font) {
                rootStyle.setProperty(PREVIEW_BTN_SIZE_VARS.font, font)
            }
            if (rootStyle.getPropertyValue(PREVIEW_BTN_SIZE_VARS.marginTop) !== marginTop) {
                rootStyle.setProperty(PREVIEW_BTN_SIZE_VARS.marginTop, marginTop)
            }
            if (rootStyle.getPropertyValue(PREVIEW_BTN_SIZE_VARS.radius) !== radius) {
                rootStyle.setProperty(PREVIEW_BTN_SIZE_VARS.radius, radius)
            }
        }

        const schedulePreviewButtonSize = () => {
            if (previewSizeRaf) return
            previewSizeRaf = requestAnimationFrame(() => {
                previewSizeRaf = null
                applyPreviewButtonSize()
            })
        }

        // 預覽換檔或重繪時 Menu 按鈕可能被替換，重新掛上 ResizeObserver
        const watchPreviewButton = () => {
            const ref = getPreviewMenuButton()

            if (previewSizeObserver && previewSizeObserverTarget === ref) return

            if (previewSizeObserver) {
                previewSizeObserver.disconnect()
                previewSizeObserver = null
            }

            previewSizeObserverTarget = ref
            if (ref && typeof ResizeObserver === 'function') {
                previewSizeObserver = new ResizeObserver(schedulePreviewButtonSize)
                previewSizeObserver.observe(ref)
            }

            schedulePreviewButtonSize()
        }

        onPreviewWindowResize = () => schedulePreviewButtonSize()
        window.addEventListener('resize', onPreviewWindowResize)
        window.addEventListener('orientationchange', onPreviewWindowResize)

        // 冪等注入：每次呼叫都先檢查 DOM，已存在就跳過
        const addPreviewFullscreenButton = () => {
            const controls = document.querySelector('.file-show .bar .controls')
            if (!controls) return

            // 已存在就不重複插入
            if (controls.querySelector('.preview-controls-fullscreen-btn')) {
                watchPreviewButton()
                return
            }

            const btn = document.createElement('button')
            btn.className = 'preview-controls-fullscreen-btn'
            btn.title = 'Toggle Fullscreen'
            btn.innerHTML = '<span aria-hidden="true">⛶</span>'
            btn.onclick = toggleFullscreen

            // 不依賴 Close 按鈕：有就插在它前面，沒有就 append
            const closeBtn = controls.querySelector('button[title="Close"]')
            if (closeBtn) {
                controls.insertBefore(btn, closeBtn)
            } else {
                controls.appendChild(btn)
            }

            watchPreviewButton()
        }

        // 觀察 body 深層變化（subtree: true），預覽打開/關閉都會命中
        if (previewObserver) {
            previewObserver.disconnect()
            previewObserver = null
        }
        previewObserver = new MutationObserver(() => {
            addPreviewFullscreenButton()
        })
        previewObserver.observe(document.body, {
            childList: true,
            subtree: true,
            attributes: false
        })

        // 初次 + 兜底定時
        addPreviewFullscreenButton()
        const delays = [300, 800, 1500]
        delays.forEach(delay => {
            setTimeout(addPreviewFullscreenButton, delay)
        })
    }

    // ============================================================
    // 7. 收納菜單功能（先排序後隱藏）
    // ============================================================
    const isCollapseEnabled = () => {
        return config.enableCollapseMenu === true
    }

    const getDefaultButtons = () => {
        const buttons = []
        if (!config.hideSelectBtn) buttons.push('select-button')
        if (!config.hideSearchBtn) buttons.push('search-button')
        if (!config.hideZipBtn) buttons.push('zip-button')
        buttons.push(
            'user-button',
            'options-button',
            'hfs-sync-button',
            'menu-bar-qp-btn',
            'menu-bar-walkie-btn'
        )
        return buttons
    }

    const getToggleButtonSelectors = () => {
        if (!isCollapseEnabled()) return []
        
        const list = config.collapseButtons || ''
        const items = list.split('\n')
            .map(s => s.trim())
            .filter(s => s && s.length > 0)
        
        let buttons = items.length > 0 ? items : getDefaultButtons()
        
        const hiddenByConfig = []
        if (config.hideSelectBtn) hiddenByConfig.push('select-button')
        if (config.hideSearchBtn) hiddenByConfig.push('search-button')
        if (config.hideZipBtn) hiddenByConfig.push('zip-button')
        
        buttons = buttons.filter(btn => !hiddenByConfig.includes(btn))
        
        return buttons
    }

    let isCollapseExpanded = false
    let collapseToggleButton = null
    let collapseTargetButtons = []
    let collapseObserver = null
    let collapseRebuildTimeout = null
    let collapseCreateRetries = 0
    const MAX_CREATE_RETRIES = 3  // 最多重試3次

    const matchesSelector = (el, selector) => {
        if (!el) return false
        if (el.id === selector) return true
        if (el.classList && el.classList.contains(selector)) return true
        return false
    }

    const getCollapseTargetButtons = () => {
        const menuBar = document.getElementById('menu-bar')
        if (!menuBar) return []

        const selectors = getToggleButtonSelectors()
        if (selectors.length === 0) return []

        const children = Array.from(menuBar.children)
        const buttons = []

        children.forEach(el => {
            if (el.id === 'collapse-toggle-btn') return
            for (const selector of selectors) {
                if (matchesSelector(el, selector)) {
                    buttons.push(el)
                    break
                }
            }
        })

        return buttons
    }

    const forceHideButton = (btn) => {
        if (!btn) return
        if (!btn.dataset.origDisplay) {
            const computedStyle = window.getComputedStyle(btn)
            btn.dataset.origDisplay = computedStyle.display || 'inline-flex'
        }
        btn.style.setProperty('display', 'none', 'important')
    }

    const forceShowButton = (btn) => {
        if (!btn) return
        const display = btn.dataset.origDisplay || 'inline-flex'
        btn.style.setProperty('display', display, 'important')
    }

    const applyCollapseState = () => {
        if (!isCollapseEnabled()) return
        
        const menuBar = document.getElementById('menu-bar')
        if (!menuBar) return
        
        collapseTargetButtons = getCollapseTargetButtons()
        
        if (isCollapseExpanded) {
            collapseTargetButtons.forEach(btn => {
                forceShowButton(btn)
            })
        } else {
            collapseTargetButtons.forEach(btn => {
                forceHideButton(btn)
            })
        }
    }

    const initCollapseButtons = () => {
        collapseTargetButtons = getCollapseTargetButtons()
        collapseTargetButtons.forEach(btn => {
            forceHideButton(btn)
        })
        isCollapseExpanded = false
        if (collapseToggleButton) {
            updateToggleButtonText(false)
        }
    }

    // 更新 toggle 按鈕文字
    const updateToggleButtonText = (expanded) => {
        if (!collapseToggleButton) return
        
        collapseToggleButton.innerHTML = ''
        
        const iconSpan = document.createElement('span')
        iconSpan.setAttribute('aria-hidden', 'true')
        iconSpan.textContent = expanded ? '✕' : 'Ⓜ\uFE0E'
        
        const labelSpan = document.createElement('span')
        labelSpan.className = 'btn-label'
        labelSpan.textContent = 'Menu'
        
        collapseToggleButton.appendChild(iconSpan)
        collapseToggleButton.appendChild(labelSpan)
        
        collapseToggleButton.title = expanded ? 'Hide buttons' : 'Show hidden buttons'
        
        if (expanded) {
            collapseToggleButton.classList.add('expanded')
        } else {
            collapseToggleButton.classList.remove('expanded')
        }
    }

    const showCollapseButtons = () => {
        if (isCollapseExpanded) return
        collapseTargetButtons.forEach(btn => {
            forceShowButton(btn)
        })
        isCollapseExpanded = true
        updateToggleButtonText(true)
    }

    const hideCollapseButtons = () => {
        if (!isCollapseExpanded) return
        collapseTargetButtons.forEach(btn => {
            forceHideButton(btn)
        })
        isCollapseExpanded = false
        updateToggleButtonText(false)
    }

    const toggleCollapseButtons = (e) => {
        if (e) e.stopPropagation()
        collapseTargetButtons = getCollapseTargetButtons()
        if (isCollapseExpanded) {
            hideCollapseButtons()
        } else {
            showCollapseButtons()
        }
    }

    const handleOutsideClick = (e) => {
        if (!isCollapseExpanded) return
        if (!collapseToggleButton) return
        
        const target = e.target
        
        if (collapseToggleButton.contains(target)) return
        
        for (const btn of collapseTargetButtons) {
            if (btn.contains(target)) {
                return
            }
        }
        
        hideCollapseButtons()
    }

    //  創建 collapse-toggle-btn
    const createCollapseToggleButton = () => {
        if (!isCollapseEnabled()) {
            removeCollapseToggleButton()
            return
        }

        const menuBar = document.getElementById('menu-bar')
        if (!menuBar) {
            // 重試機制
            if (collapseCreateRetries < MAX_CREATE_RETRIES) {
                collapseCreateRetries++
                setTimeout(createCollapseToggleButton, 200)
            }
            return
        }

        // 如果已存在，不重複創建
        const existingBtn = document.getElementById('collapse-toggle-btn')
        if (existingBtn) {
            collapseToggleButton = existingBtn
            const label = collapseToggleButton.querySelector('.btn-label')
            if (!label) {
                updateToggleButtonText(isCollapseExpanded)
            }
            initCollapseButtons()
            setTimeout(scheduleReorder, 50)
            return
        }

        collapseTargetButtons = getCollapseTargetButtons()
        if (collapseTargetButtons.length === 0) {
            removeCollapseToggleButton()
            return
        }

        collapseToggleButton = document.createElement('button')
        collapseToggleButton.id = 'collapse-toggle-btn'
        collapseToggleButton.className = 'collapse-toggle-btn'
        collapseToggleButton.title = 'Show hidden buttons'
        collapseToggleButton.setAttribute('aria-label', 'Toggle hidden buttons')
        
        updateToggleButtonText(false)
        collapseToggleButton.addEventListener('click', toggleCollapseButtons)

        // 直接追加到 menu-bar，由排序功能決定位置
        menuBar.appendChild(collapseToggleButton)
        
        initCollapseButtons()
        document.addEventListener('click', handleOutsideClick)
        setTimeout(scheduleReorder, 100)
        
        // 重置重試計數
        collapseCreateRetries = 0
    }

    const removeCollapseToggleButton = () => {
        if (collapseToggleButton) {
            collapseToggleButton.remove()
            collapseToggleButton = null
        }
        collapseTargetButtons.forEach(btn => {
            if (btn.dataset.origDisplay) {
                btn.style.removeProperty('display')
                delete btn.dataset.origDisplay
            } else {
                btn.style.removeProperty('display')
            }
        })
        collapseTargetButtons = []
        isCollapseExpanded = false
        document.removeEventListener('click', handleOutsideClick)
    }

    const rebuildCollapse = () => {
        if (collapseRebuildTimeout) {
            clearTimeout(collapseRebuildTimeout)
        }
        collapseRebuildTimeout = setTimeout(() => {
            if (collapseObserver) {
                collapseObserver.disconnect()
                collapseObserver = null
            }
            
            collapseTargetButtons.forEach(btn => {
                if (btn.dataset.origDisplay) {
                    btn.style.removeProperty('display')
                    delete btn.dataset.origDisplay
                } else {
                    btn.style.removeProperty('display')
                }
            })
            collapseTargetButtons = []
            isCollapseExpanded = false
            
            collapseCreateRetries = 0
            createCollapseToggleButton()
            setupCollapseObserver()
            
            collapseRebuildTimeout = null
        }, 100)
    }

    const setupCollapseObserver = () => {
        if (collapseObserver) {
            collapseObserver.disconnect()
            collapseObserver = null
        }

        const menuBar = document.getElementById('menu-bar')
        if (!menuBar) {
            setTimeout(setupCollapseObserver, 200)
            return
        }

        collapseObserver = new MutationObserver(() => {
            applyCollapseState()
        })

        collapseObserver.observe(menuBar, {
            childList: true,
            subtree: false,
            attributes: true,
            attributeFilter: ['style']
        })
    }

    HFS.onEvent('configChanged', () => {
        setTimeout(rebuildCollapse, 200)
    })

    HFS.watchState('list', () => {
        setTimeout(() => {
            scheduleReorder()
            setTimeout(applyCollapseState, 100)
        }, 50)
    }, false)

    // 延遲初始化（由 appendMenuBar 事件觸發創建，這裡作為備用）
    setTimeout(() => {
        createCollapseToggleButton()
        setupCollapseObserver()
        setTimeout(scheduleReorder, 100)
        setTimeout(applyCollapseState, 200)
    }, 300)

    HFS.onEvent('beforeUnload', () => {
        if (collapseObserver) {
            collapseObserver.disconnect()
            collapseObserver = null
        }
        if (collapseRebuildTimeout) {
            clearTimeout(collapseRebuildTimeout)
            collapseRebuildTimeout = null
        }
        if (collapseToggleButton) {
            collapseToggleButton.remove()
            collapseToggleButton = null
        }
        if (tileSizeClickTimer) {
            clearTimeout(tileSizeClickTimer)
            tileSizeClickTimer = null
        }
        if (breadcrumbSizeObserver) {
            breadcrumbSizeObserver.disconnect()
            breadcrumbSizeObserver = null
            breadcrumbSizeObserverTarget = null
        }
        if (breadcrumbSizeRaf) {
            cancelAnimationFrame(breadcrumbSizeRaf)
            breadcrumbSizeRaf = null
        }
        window.removeEventListener('resize', onWindowResize)
        window.removeEventListener('orientationchange', onWindowResize)
        if (previewObserver) {
            previewObserver.disconnect()
            previewObserver = null
        }
        if (previewSizeObserver) {
            previewSizeObserver.disconnect()
            previewSizeObserver = null
        }
        if (previewSizeRaf) {
            cancelAnimationFrame(previewSizeRaf)
            previewSizeRaf = null
        }
        if (onPreviewWindowResize) {
            window.removeEventListener('resize', onPreviewWindowResize)
            window.removeEventListener('orientationchange', onPreviewWindowResize)
            onPreviewWindowResize = null
        }
        document.removeEventListener('click', handleOutsideClick)
    })
}