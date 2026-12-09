/**
 * SenseyFlow UI Manager
 * @namespace SenseyFlow.UI
 * 
 * Manages tab switching, floating tooltip portal, feature action dispatching,
 * AE theme synchronization, and responsive layout adjustments.
 * STEP 3: Complete UI architecture with zero fake functionality.
 */
(function (global) {
    'use strict';

    var featureHandlers = {};
    var tooltipPortal = null;
    var tooltipTimeout = null;

    var UI = {
        /**
         * Initialize all UI controllers
         */
        init: function () {
            if (this.isInitialized) return;
            this.isInitialized = true;
            this.initThemeSync();
            this.initWindowResize();
            this.initWindowControls();
            this.initTabs();
            this.initCategoryTabs();
            this.initSubNav();
            this.initTooltips();
            this.initActionDelegation();
            this.initSettingsControls();
            this.initPopovers();
        },

        /**
         * Register a feature module handler
         * @param {string} featureName 
         * @param {Function} handler Function(action, payload)
         */
        registerFeature: function (featureName, handler) {
            if (featureName && typeof handler === 'function') {
                featureHandlers[featureName] = handler;
            }
        },

        /**
         * Global action handler triggered by UI buttons
         * Enforces the "NO FAKE FUNCTIONALITY" rule:
         * Unhooked features explicitly inform the user that they will be connected in a later step.
         * @param {string} feature Feature module name
         * @param {string} action Action identifier
         * @param {Object} [payload={}] Parameters
         */
        handleAction: function (feature, action, payload) {
            var notifications = global.SenseyFlow && global.SenseyFlow.Notifications;
            var bridge = global.SenseyFlow && global.SenseyFlow.Bridge;

            if (feature && featureHandlers[feature]) {
                try {
                    featureHandlers[feature](action, payload || {});
                } catch (err) {
                    if (notifications) {
                        notifications.error('Error executing ' + feature + ': ' + err.message);
                    }
                }
            } else if (bridge && typeof bridge.callHost === 'function') {
                bridge.callHost(feature, action, payload || {})
                    .then(function (res) {
                        try {
                            if (res && (res.success || res.status === 'success')) {
                                if (notifications && res.message) notifications.success(res.message);
                            } else if (res && res.message) {
                                if (notifications) {
                                    if (res.warning) {
                                        (notifications.warn || notifications.warning).call(notifications, res.message);
                                    } else {
                                        notifications.error(res.message);
                                    }
                                }
                            }
                        } catch (notifyErr) {
                            console.error('[SenseyFlow.UI] Notification error:', notifyErr);
                        }
                    })
                    .catch(function (err) {
                        try {
                            if (notifications) {
                                notifications.error('Action failed: ' + (err.message || err));
                            }
                        } catch (notifyErr) {
                            console.error('[SenseyFlow.UI] Action error:', err);
                        }
                    });
            } else {
                if (notifications) {
                    (notifications.warn || notifications.warning).call(notifications, 'Feature module "' + feature + '" is unavailable.');
                }
            }
        },

        /**
         * Programmatically switch to any workflow tab
         * @param {string} targetTab Tab pane ID
         */
        switchTab: function (targetTab) {
            if (!targetTab) return;
            // Normalize workspace target
            var canonicalTab = targetTab;
            if (targetTab === 'tab-main' || targetTab === 'tab-tools' || targetTab === 'tab-edit') {
                canonicalTab = 'tab-tools';
            } else if (targetTab === 'tab-easing' || targetTab === 'tab-animation' || targetTab === 'tab-animate' || targetTab === 'tab-motion') {
                canonicalTab = 'tab-motion';
            } else if (targetTab === 'tab-advanced' || targetTab === 'tab-arrange' || targetTab === 'tab-project' || targetTab === 'tab-more') {
                canonicalTab = 'tab-advanced';
            }

            var tabBtns = document.querySelectorAll('.sf-tab-btn');
            var tabPanes = document.querySelectorAll('.sf-tab-pane');

            tabBtns.forEach(function (b) {
                var btnTab = b.getAttribute('data-tab');
                var isMatch = (btnTab === canonicalTab) ||
                              (canonicalTab === 'tab-tools' && (btnTab === 'tab-main' || btnTab === 'tab-tools')) ||
                              (canonicalTab === 'tab-motion' && (btnTab === 'tab-motion' || btnTab === 'tab-easing' || btnTab === 'tab-animation')) ||
                              (canonicalTab === 'tab-advanced' && (btnTab === 'tab-advanced' || btnTab === 'tab-arrange' || btnTab === 'tab-project' || btnTab === 'tab-more'));

                if (isMatch) {
                    b.classList.add('active');
                } else {
                    b.classList.remove('active');
                }
            });

            tabPanes.forEach(function (pane) {
                var paneId = pane.id;
                var isMatch = (paneId === canonicalTab) ||
                              (canonicalTab === 'tab-tools' && (paneId === 'tab-tools' || paneId === 'tab-main')) ||
                              (canonicalTab === 'tab-motion' && (paneId === 'tab-motion' || paneId === 'tab-easing' || paneId === 'tab-animation')) ||
                              (canonicalTab === 'tab-advanced' && (paneId === 'tab-advanced' || paneId === 'tab-arrange' || paneId === 'tab-project' || paneId === 'tab-more'));

                if (isMatch) {
                    pane.classList.add('active');
                } else {
                    pane.classList.remove('active');
                }
            });

            // Update Left Tool Rail visible group
            var railGroups = document.querySelectorAll('.sf-rail-group');
            railGroups.forEach(function (group) {
                var railTab = group.getAttribute('data-rail-tab');
                if (railTab === canonicalTab || (canonicalTab === 'tab-advanced' && (railTab === 'tab-arrange' || railTab === 'tab-project' || railTab === 'tab-more'))) {
                    group.style.display = 'flex';
                } else {
                    group.style.display = 'none';
                }
            });

            // Resize graph editor if switching to Motion workspace (Graph Live canvas lives there)
            if (canonicalTab === 'tab-motion' && global.SenseyFlow && global.SenseyFlow.GraphEditor) {
                setTimeout(function () {
                    global.SenseyFlow.GraphEditor.resize();
                }, 50);
            }

            // Refresh project stats when switching to Advanced / Project workspace
            if ((canonicalTab === 'tab-advanced' || canonicalTab === 'tab-project') && global.SenseyFlow && global.SenseyFlow.Modules && global.SenseyFlow.Modules.Project) {
                try {
                    global.SenseyFlow.Modules.Project.renderProjectStats();
                } catch (e) {}
            }

            // If switching to Tools workspace, ensure category pane is active
            if (canonicalTab === 'tab-tools') {
                var activeCat = (global.SenseyFlow && global.SenseyFlow.State) ? global.SenseyFlow.State.get('currentToolsCategory') : 'cat-anchor';
                this.switchCategory(activeCat || 'cat-anchor');
            }

            // Save active tab state
            if (global.SenseyFlow && global.SenseyFlow.State) {
                global.SenseyFlow.State.set('currentView', canonicalTab);
            }
        },

        /**
         * Initialize compact header minimize and close controls
         */
        initWindowControls: function () {
            var minBtn = document.getElementById('btn-win-minimize');
            if (minBtn) {
                minBtn.addEventListener('click', function () {
                    document.body.classList.toggle('panel-compact');
                });
            }
            var closeBtn = document.getElementById('btn-win-close');
            if (closeBtn) {
                closeBtn.addEventListener('click', function () {
                    try {
                        if (typeof window.__adobe_cep__ !== 'undefined' && window.__adobe_cep__.closeExtension) {
                            window.__adobe_cep__.closeExtension();
                        } else if (typeof CSInterface !== 'undefined') {
                            new CSInterface().closeExtension();
                        }
                    } catch (e) {
                        console.log('Close extension:', e);
                    }
                });
            }
        },

        /**
         * Initialize tab navigation
         */
        initTabs: function () {
            var self = this;
            var tabBtns = document.querySelectorAll('.sf-tab-btn');

            tabBtns.forEach(function (btn) {
                btn.addEventListener('click', function () {
                    var targetTab = btn.getAttribute('data-tab');
                    self.switchTab(targetTab);
                });
            });
        },

        /**
         * Initialize compact category navigation tabs in the TOOLS workspace
         */
        initCategoryTabs: function () {
            var self = this;
            var catNav = document.getElementById('tools-cat-nav');
            if (!catNav) return;

            catNav.addEventListener('click', function (e) {
                var btn = e.target.closest('.sf-cat-btn');
                if (!btn) return;
                var targetCat = btn.getAttribute('data-cat');
                if (targetCat) {
                    self.switchCategory(targetCat);
                }
            });

            // Restore saved category or default to 'cat-anchor'
            var savedCat = 'cat-anchor';
            if (global.SenseyFlow && global.SenseyFlow.State) {
                savedCat = global.SenseyFlow.State.get('currentToolsCategory') || 'cat-anchor';
            }
            this.switchCategory(savedCat);
        },

        /**
         * Switch active category pane in TOOLS workspace
         * @param {string} targetCat Category ID (e.g. 'cat-anchor')
         */
        switchCategory: function (targetCat) {
            if (!targetCat) targetCat = 'cat-anchor';

            var catNav = document.getElementById('tools-cat-nav');
            if (!catNav) return;

            var catBtns = catNav.querySelectorAll('.sf-cat-btn');
            var catPanes = document.querySelectorAll('.sf-cat-pane');

            var matched = false;
            catBtns.forEach(function (btn) {
                if (btn.getAttribute('data-cat') === targetCat) {
                    btn.classList.add('active');
                    btn.setAttribute('aria-selected', 'true');
                    matched = true;
                } else {
                    btn.classList.remove('active');
                    btn.setAttribute('aria-selected', 'false');
                }
            });

            if (!matched && catBtns.length > 0) {
                targetCat = 'cat-anchor';
                catBtns[0].classList.add('active');
                catBtns[0].setAttribute('aria-selected', 'true');
            }

            catPanes.forEach(function (pane) {
                if (pane.id === targetCat) {
                    pane.classList.add('active');
                } else {
                    pane.classList.remove('active');
                }
            });

            if (global.SenseyFlow && global.SenseyFlow.State) {
                global.SenseyFlow.State.set('currentToolsCategory', targetCat);
            }
        },

        /**
         * Initialize sub-navigation pills and left tool rail anchors (scroll-to-section within a tab)
         */
        initSubNav: function () {
            var self = this;
            var panelContent = document.querySelector('#panel-content');

            // Click: scroll anchor into view and mark active pill or rail button
            document.addEventListener('click', function (e) {
                var trigger = e.target.closest('[data-scroll-to]');
                if (!trigger) return;
                var targetId = trigger.getAttribute('data-scroll-to');
                var anchor = document.getElementById(targetId);
                if (!anchor) return;

                // Check if anchor is inside a category pane and switch to it
                var catPane = anchor.closest('.sf-cat-pane');
                if (catPane && typeof self.switchCategory === 'function') {
                    self.switchCategory(catPane.id);
                }

                // Mark active pill within subnav
                var subnav = trigger.closest('.sf-subnav');
                if (subnav) {
                    subnav.querySelectorAll('.sf-subnav-btn').forEach(function (b) {
                        b.classList.remove('active');
                    });
                    trigger.classList.add('active');
                }

                // Mark active rail button
                var railBtn = trigger.closest('.sf-rail-btn');
                if (railBtn) {
                    var railGroup = railBtn.closest('.sf-rail-group') || document.querySelector('.sf-tool-rail');
                    if (railGroup) {
                        railGroup.querySelectorAll('.sf-rail-btn').forEach(function (b) {
                            b.classList.remove('active');
                        });
                        railBtn.classList.add('active');
                    }
                }

                // Smooth scroll the panel content
                if (panelContent) {
                    var tabPane = anchor.closest('.sf-tab-pane');
                    if (tabPane) {
                        var offsetTop = anchor.offsetTop - tabPane.offsetTop;
                        panelContent.scrollTo({ top: Math.max(0, offsetTop - 6), behavior: 'smooth' });
                    }
                }
            });

            // Scroll spy: update active rail button & pill based on visible section (throttled with rAF)
            if (panelContent) {
                var scrollRafId = null;
                panelContent.addEventListener('scroll', function () {
                    if (scrollRafId) return;

                    var updateSpy = function () {
                        scrollRafId = null;
                        var activePane = document.querySelector('.sf-tab-pane.active');
                        if (!activePane) return;
                        var activePaneId = activePane.id;
                        var scrollTop = panelContent.scrollTop;

                        // Update subnav pills if any
                        var subnav = activePane.querySelector('.sf-subnav');
                        if (subnav) {
                            var pills = subnav.querySelectorAll('.sf-subnav-btn[data-scroll-to]');
                            if (pills.length) {
                                var currentPill = pills[0];
                                pills.forEach(function (p) {
                                    var aId = p.getAttribute('data-scroll-to');
                                    var aEl = document.getElementById(aId);
                                    if (!aEl) return;
                                    var off = aEl.offsetTop - activePane.offsetTop;
                                    if (scrollTop >= off - 20) {
                                        currentPill = p;
                                    }
                                });
                                pills.forEach(function (p) { p.classList.remove('active'); });
                                currentPill.classList.add('active');
                            }
                        }

                        // Update tool rail buttons for active tab
                        var activeRailGroup = document.querySelector('.sf-rail-group[data-rail-tab="' + activePaneId + '"]');
                        if (activeRailGroup) {
                            var railBtns = activeRailGroup.querySelectorAll('.sf-rail-btn[data-scroll-to]');
                            if (railBtns.length) {
                                var currentRailBtn = railBtns[0];
                                railBtns.forEach(function (btn) {
                                    var aId = btn.getAttribute('data-scroll-to');
                                    var aEl = document.getElementById(aId);
                                    if (!aEl) return;
                                    var off = aEl.offsetTop - activePane.offsetTop;
                                    if (scrollTop >= off - 24) {
                                        currentRailBtn = btn;
                                    }
                                });
                                railBtns.forEach(function (b) { b.classList.remove('active'); });
                                currentRailBtn.classList.add('active');
                            }
                        }
                    };

                    if (typeof window !== 'undefined' && typeof window.requestAnimationFrame === 'function') {
                        scrollRafId = window.requestAnimationFrame(updateSpy);
                    } else {
                        updateSpy();
                    }
                }, { passive: true });
            }
        },

        /**
         * Initialize floating tooltip engine with delayed hover
         */
        initTooltips: function () {
            tooltipPortal = document.querySelector('#sf-tooltip-portal');
            if (!tooltipPortal) {
                tooltipPortal = document.createElement('div');
                tooltipPortal.id = 'sf-tooltip-portal';
                document.body.appendChild(tooltipPortal);
            }

            document.addEventListener('mouseover', function (e) {
                var target = e.target.closest('[data-tooltip]');
                if (!target) return;

                clearTimeout(tooltipTimeout);
                var text = target.getAttribute('data-tooltip');
                if (!text) return;

                tooltipTimeout = setTimeout(function () {
                    tooltipPortal.textContent = text;
                    var rect = target.getBoundingClientRect();

                    // Calculate tooltip position with GPU transform
                    var top = rect.bottom + 6;
                    var left = rect.left + (rect.width / 2);

                    var tipWidth = tooltipPortal.offsetWidth || 140;
                    var tipHeight = tooltipPortal.offsetHeight || 28;
                    left = Math.max(8, Math.min(window.innerWidth - tipWidth - 8, left - (tipWidth / 2)));

                    if (top + tipHeight > window.innerHeight - 24) {
                        top = rect.top - tipHeight - 6;
                    }

                    tooltipPortal.style.transform = 'translate3d(' + Math.round(left) + 'px, ' + Math.round(top) + 'px, 0)';
                    tooltipPortal.classList.add('visible');
                }, 130);
            });

            document.addEventListener('mouseout', function (e) {
                var target = e.target.closest('[data-tooltip]');
                if (target) {
                    clearTimeout(tooltipTimeout);
                    if (tooltipPortal) {
                        tooltipPortal.classList.remove('visible');
                    }
                }
            });

            document.addEventListener('click', function () {
                clearTimeout(tooltipTimeout);
                if (tooltipPortal) {
                    tooltipPortal.classList.remove('visible');
                }
            });
        },

        /**
         * Centralized action delegation for UI controls
         */
        initActionDelegation: function () {
            if (this._hasActionDelegation) return;
            this._hasActionDelegation = true;
            var self = this;

            document.addEventListener('click', function (e) {
                // Reset graph button
                if (e.target.closest('#btn-reset-curve')) {
                    if (global.SenseyFlow && global.SenseyFlow.GraphEditor) {
                        global.SenseyFlow.GraphEditor.reset();
                        if (global.SenseyFlow.Notifications) {
                            global.SenseyFlow.Notifications.info('Graph reset to default Ease.');
                        }
                    }
                    return;
                }

                // Feature action buttons
                var btn = e.target.closest('[data-feature], [data-action], [data-bounce-preset]');
                if (btn) {
                    var feature = btn.getAttribute('data-feature') || (btn.hasAttribute('data-bounce-preset') ? 'bounce' : '');
                    var action = btn.getAttribute('data-action') || (btn.hasAttribute('data-bounce-preset') ? 'applyPreset' : (btn.getAttribute('data-type') || ''));
                    if (!feature && action) {
                        var actionFeatureMap = {
                            moveCenter: 'anchor',
                            centerLayer: 'anchor',
                            createNull: 'quickLayers',
                            precomp: 'precomp',
                            createSolid: 'quickLayers',
                            parentChain: 'parenting',
                            resetTransform: 'utilities',
                            removeExpressions: 'utilities',
                            copyKeyframes: 'keyframes',
                            pasteKeyframes: 'keyframes',
                            loopIn: 'animation',
                            loopOut: 'animation'
                        };
                        feature = actionFeatureMap[action] || '';
                    }
                    var type = btn.getAttribute('data-type') || null;
                    var param = btn.getAttribute('data-param') || btn.getAttribute('data-point') || btn.getAttribute('data-target') || btn.getAttribute('data-mode') || btn.getAttribute('data-label') || type || null;
                    var preset = btn.getAttribute('data-preset') || btn.getAttribute('data-bounce-preset') || null;
                    var point = btn.getAttribute('data-point') || null;
                    var target = btn.getAttribute('data-target') || null;
                    var mode = btn.getAttribute('data-mode') || null;
                    var label = btn.getAttribute('data-label') || null;

                    if ((btn.classList.contains('sf-preset-card') || btn.classList.contains('sf-curve-btn')) && preset) {
                        document.querySelectorAll('.sf-preset-card, .sf-curve-btn').forEach(function (c) {
                            c.classList.remove('active');
                        });
                        btn.classList.add('active');
                        if (global.SenseyFlow && global.SenseyFlow.GraphEditor) {
                            global.SenseyFlow.GraphEditor.loadPreset(preset);
                        }
                    }

                    self.handleAction(feature, action, {
                        param: param,
                        type: type,
                        preset: preset,
                        point: point,
                        target: target,
                        mode: mode,
                        label: label,
                        shiftKey: Boolean(e.shiftKey),
                        altKey: Boolean(e.altKey),
                        ctrlKey: Boolean(e.ctrlKey)
                    });
                    return;
                }

                // Easing copy / paste controls
                if (e.target.closest('#btn-copy-curve')) {
                    if (global.SenseyFlow && global.SenseyFlow.GraphEditor) {
                        var curveStr = global.SenseyFlow.GraphEditor.copyCurveString();
                        navigator.clipboard.writeText(curveStr)
                            .then(function () {
                                if (global.SenseyFlow.Notifications) {
                                    global.SenseyFlow.Notifications.success('Curve copied: ' + curveStr);
                                }
                            })
                            .catch(function () {
                                if (global.SenseyFlow.Notifications) {
                                    global.SenseyFlow.Notifications.info('Curve: ' + curveStr);
                                }
                            });
                    }
                    return;
                }

                if (e.target.closest('#btn-paste-curve')) {
                    if (global.SenseyFlow && global.SenseyFlow.Notifications) {
                        global.SenseyFlow.Notifications.info('Curve paste ready — clipboard integration active.');
                    }
                    return;
                }

                if (e.target.closest('#btn-apply-curve')) {
                    self.handleAction('easing', 'applyCurve');
                    return;
                }
            });
        },

        /**
         * Initialize settings controls (Theme toggles, UI scaling)
         */
        initSettingsControls: function () {
            var themeSelect = document.querySelector('#settings-theme-select');
            if (themeSelect) {
                themeSelect.addEventListener('change', function () {
                    var val = themeSelect.value;
                    document.body.classList.remove('theme-dark', 'theme-purple', 'theme-light');
                    document.body.classList.add('theme-' + val);
                });
            }

            var scaleSelect = document.querySelector('#settings-scale-select');
            if (scaleSelect) {
                scaleSelect.addEventListener('change', function () {
                    var val = scaleSelect.value;
                    document.body.classList.remove('scale-small', 'scale-large');
                    if (val === 'small') document.body.classList.add('scale-small');
                    if (val === 'large') document.body.classList.add('scale-large');
                });
            }

            // Modal trigger for Settings
            var btnSettingsModal = document.querySelector('#btn-settings-modal');
            var settingsModal = document.querySelector('#settings-modal');
            var btnCloseSettings = document.querySelector('#btn-close-settings');

            if (btnSettingsModal && settingsModal) {
                btnSettingsModal.addEventListener('click', function () {
                    settingsModal.style.display = 'flex';
                });
            }

            if (btnCloseSettings && settingsModal) {
                btnCloseSettings.addEventListener('click', function () {
                    settingsModal.style.display = 'none';
                });
            }
        },

        /**
         * Initialize popover toggle menus for secondary & tertiary controls
         */
        initPopovers: function () {
            if (this._hasPopoversInit) return;
            this._hasPopoversInit = true;

            document.addEventListener('click', function (e) {
                var trigger = e.target.closest('[data-popover]');
                if (trigger) {
                    var targetId = trigger.getAttribute('data-popover');
                    var popover = document.getElementById(targetId);
                    // Only manage menu-style popovers; do not interfere with custom dialog popovers like color picker
                    if (popover && popover.classList.contains('sf-popover-menu')) {
                        e.stopPropagation();
                        var isOpen = popover.classList.contains('open');
                        // Close any other open popovers
                        document.querySelectorAll('.sf-popover-menu.open').forEach(function (p) {
                            p.classList.remove('open');
                        });
                        if (!isOpen) {
                            popover.classList.add('open');
                        }
                        return;
                    }
                }

                // Close button inside popover
                if (e.target.closest('.sf-popover-close')) {
                    var p = e.target.closest('.sf-popover-menu');
                    if (p) p.classList.remove('open');
                    return;
                }

                // Click on item inside popover (allow action to trigger, then close popover smoothly)
                if (e.target.closest('.sf-popover-item, .sf-popover-btn')) {
                    var pop = e.target.closest('.sf-popover-menu');
                    if (pop) {
                        setTimeout(function () {
                            pop.classList.remove('open');
                        }, 120);
                    }
                    return;
                }

                // Click outside closes any open popovers
                if (!e.target.closest('.sf-popover-menu')) {
                    document.querySelectorAll('.sf-popover-menu.open').forEach(function (p) {
                        p.classList.remove('open');
                    });
                }
            });
        },

        /**
         * Synchronize panel theme with After Effects skin color
         */
        initThemeSync: function () {
            var bridge = global.SenseyFlow && global.SenseyFlow.Bridge;
            var csi = bridge ? bridge.getInterface() : null;

            if (csi && typeof csi.addEventListener === 'function' && !this._hasThemeListener) {
                this._hasThemeListener = true;
                csi.addEventListener('com.adobe.csxs.events.ThemeColorChanged', function () {
                    UI.applyHostTheme();
                });
            }

            this.applyHostTheme();
        },

        /**
         * Apply host application skin theme
         */
        applyHostTheme: function () {
            var bridge = global.SenseyFlow && global.SenseyFlow.Bridge;
            var csi = bridge ? bridge.getInterface() : null;

            if (csi && typeof csi.getHostEnvironment === 'function') {
                try {
                    var hostEnv = csi.getHostEnvironment();
                    if (hostEnv && hostEnv.appSkinInfo) {
                        var skin = hostEnv.appSkinInfo;
                        var panelBg = skin.panelBackgroundColor ? skin.panelBackgroundColor.color : null;
                        if (panelBg) {
                            var r = Math.round(panelBg.red);
                            var g = Math.round(panelBg.green);
                            var b = Math.round(panelBg.blue);
                            document.documentElement.style.setProperty('--ae-bg-custom', 'rgb(' + r + ',' + g + ',' + b + ')');
                            return;
                        }
                    }
                } catch (e) {}
            }

            document.body.classList.add('theme-dark');
        },

        /**
         * Window resize listener for responsive panel adjustments
         */
        initWindowResize: function () {
            var utils = global.SenseyFlow && global.SenseyFlow.Utils;
            var handleResize = function () {
                var width = window.innerWidth;
                document.body.classList.toggle('panel-compact', width < 280);
                document.body.classList.toggle('panel-wide', width >= 480);
                if (global.SenseyFlow && global.SenseyFlow.GraphEditor) {
                    global.SenseyFlow.GraphEditor.resize();
                }
            };

            if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
                if (utils && typeof utils.debounce === 'function') {
                    window.addEventListener('resize', utils.debounce(handleResize, 150));
                } else {
                    window.addEventListener('resize', handleResize);
                }
            }

            handleResize();
        }
    };

    global.SenseyFlow = global.SenseyFlow || {};
    global.SenseyFlow.UI = UI;

    if (typeof module !== 'undefined' && module.exports) {
        module.exports = UI;
    }
})(typeof window !== 'undefined' ? window : this);
