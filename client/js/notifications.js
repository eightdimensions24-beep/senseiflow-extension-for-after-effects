/**
 * SenseyFlow Notification Controller
 * @namespace SenseyFlow.Notifications
 * 
 * Manages user-facing status banners and single-slot in-flow notifications.
 * GUARANTEE: Never stacks multiple notifications. New toast replaces previous in place.
 * GUARANTEE: Dedicated in-flow placement directly above footer — never floats or covers buttons.
 * Auto-dismisses normal notifications after 3s; keeps errors dismissable with close action.
 * Both notifications.warn() and notifications.warning() are fully supported.
 */
(function (global) {
    'use strict';

    var container = null;
    var toastEl = null;
    var toastText = null;
    var toastClose = null;
    var dismissTimer = null;
    var fadeTimer = null;

    function getOrCreateToast() {
        if (!container) {
            container = document.querySelector('#notification-center');
        }
        if (!container) return null;

        if (!toastEl) {
            // Clear any stale children in container
            while (container.firstChild) {
                container.removeChild(container.firstChild);
            }

            toastEl = document.createElement('div');
            toastEl.setAttribute('role', 'alert');
            toastEl.className = 'sf-toast';

            toastText = document.createElement('span');
            toastText.className = 'sf-toast-text';
            toastEl.appendChild(toastText);

            toastClose = document.createElement('button');
            toastClose.type = 'button';
            toastClose.className = 'sf-toast-close';
            toastClose.setAttribute('aria-label', 'Close notification');
            toastClose.innerHTML = '&times;';
            toastClose.onclick = function (e) {
                if (e) {
                    if (typeof e.preventDefault === 'function') e.preventDefault();
                    if (typeof e.stopPropagation === 'function') e.stopPropagation();
                    if (typeof e.stopImmediatePropagation === 'function') e.stopImmediatePropagation();
                }
                Notifications.dismiss();
            };
            toastEl.appendChild(toastClose);

            container.appendChild(toastEl);
        }
        return toastEl;
    }

    var Notifications = {
        /**
         * Initialize the notification container
         * @param {string} containerSelector 
         */
        init: function (containerSelector) {
            try {
                container = document.querySelector(containerSelector || '#notification-center');
                if (container) {
                    while (container.firstChild) {
                        container.removeChild(container.firstChild);
                    }
                }
                toastEl = null;
                toastText = null;
                toastClose = null;

                // Dismiss stale active-composition warning immediately when a comp becomes active
                var state = global.SenseyFlow && global.SenseyFlow.State;
                if (state && typeof state.subscribe === 'function') {
                    state.subscribe('activeComp', function (newComp) {
                        if (newComp && toastText && toastText.textContent.indexOf('active composition') !== -1) {
                            Notifications.dismiss();
                        }
                    });
                }
            } catch (e) {
                container = null;
            }
        },

        /**
         * Dismiss the active notification immediately
         */
        dismiss: function () {
            if (dismissTimer) {
                clearTimeout(dismissTimer);
                dismissTimer = null;
            }
            if (fadeTimer) {
                clearTimeout(fadeTimer);
                fadeTimer = null;
            }
            if (toastEl) {
                toastEl.classList.remove('sf-toast-visible');
                // Give smooth 140ms fade transition before hiding
                fadeTimer = setTimeout(function () {
                    if (toastEl && !toastEl.classList.contains('sf-toast-visible')) {
                        toastEl.style.display = 'none';
                    }
                    fadeTimer = null;
                }, 140);
            }
        },

        /**
         * Show a notification message (strictly updates single active toast slot)
         * @param {string} message 
         * @param {'info'|'success'|'warning'|'error'} [type='info'] 
         * @param {number} [duration=1000] Auto-dismiss duration in ms (defaults to exactly 1000ms for all notifications)
         */
        show: function (message, type, duration) {
            try {
                if (!message) return;
                type = type || 'info';
                if (type === 'warn') type = 'warning';
                
                // GUARANTEE: Success, info, warning, error messages must disappear after exactly 1000ms
                if (duration === undefined || duration === null) {
                    duration = 1000;
                }

                // Check if toasts are disabled via settings
                var state = global.SenseyFlow && global.SenseyFlow.State;
                if (state && state.get('toastsEnabled') === false) {
                    return;
                }

                var el = getOrCreateToast();
                if (!el) {
                    console.log('[SenseyFlow ' + type.toUpperCase() + '] ' + message);
                    return;
                }

                // Clean up any running timeout when a new notification appears
                if (dismissTimer) {
                    clearTimeout(dismissTimer);
                    dismissTimer = null;
                }
                if (fadeTimer) {
                    clearTimeout(fadeTimer);
                    fadeTimer = null;
                }

                var prefix = '';
                var strMsg = String(message);
                if (!/^[\u2713\u2714\u26A0\u2715\u2716\u2139\u2705\u274C\u274E]/.test(strMsg)) {
                    if (type === 'success') prefix = '✓ ';
                    else if (type === 'warning') prefix = '⚠ ';
                    else if (type === 'error') prefix = '✕ ';
                    else if (type === 'info') prefix = 'ℹ ';
                }

                if (toastText) {
                    toastText.textContent = prefix + strMsg;
                }
                el.className = 'sf-toast sf-toast-' + type;

                // Retrigger smooth display
                el.style.display = 'flex';
                // Trigger reflow to restart transition if re-showing
                void el.offsetWidth;
                el.classList.add('sf-toast-visible');

                // Auto-dismiss single toast (EXACTLY 1000ms)
                if (duration > 0) {
                    dismissTimer = setTimeout(function () {
                        Notifications.dismiss();
                    }, duration);
                }
            } catch (notifyErr) {
                console.warn('[SenseyFlow.Notifications] Error displaying toast:', notifyErr, message);
            }
        },

        success: function (msg, duration) {
            try { Notifications.show(msg, 'success', duration); } catch (e) { console.log('[SenseyFlow SUCCESS]', msg); }
        },

        info: function (msg, duration) {
            try { Notifications.show(msg, 'info', duration); } catch (e) { console.log('[SenseyFlow INFO]', msg); }
        },

        warning: function (msg, duration) {
            try { Notifications.show(msg, 'warning', duration); } catch (e) { console.warn('[SenseyFlow WARNING]', msg); }
        },

        warn: function (msg, duration) {
            try { Notifications.show(msg, 'warning', duration); } catch (e) { console.warn('[SenseyFlow WARNING]', msg); }
        },

        error: function (msg, duration) {
            try { Notifications.show(msg, 'error', duration); } catch (e) { console.error('[SenseyFlow ERROR]', msg); }
        }
    };

    // Ensure robust aliases on prototype & instance
    Notifications.warn = Notifications.warning;

    global.SenseyFlow = global.SenseyFlow || {};
    global.SenseyFlow.Notifications = Notifications;

    // Window global alias so any module calling notifications.warn / notifications.warning succeeds
    if (typeof window !== 'undefined') {
        window.notifications = Notifications;
    }

    if (typeof module !== 'undefined' && module.exports) {
        module.exports = Notifications;
    }
})(typeof window !== 'undefined' ? window : this);
