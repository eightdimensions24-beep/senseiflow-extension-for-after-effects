/**
 * SenseyFlow Frontend Module - Backup & Project Snapshot Tools
 * @namespace SenseyFlow.Modules.Backup
 * 
 * STEP 13: Backup & Snapshot System:
 * - Creates timestamped .aep copies in 'SenseyFlow_Snapshots' directory next to project file
 * - Uses native File.copy() without altering active project or dirtying undo stack
 * - Interactive snapshot list with metadata (file size, timestamp)
 * - Safe snapshot deletion with confirmation modal
 * - Open snapshot directory in Windows Explorer
 */
(function (global) {
    'use strict';

    var Backup = {
        id: 'backup',
        name: 'Backup / Snapshot',
        version: '1.0.0',
        isLoaded: false,

        /**
         * Initialize module and bind UI controls
         */
        init: function () {
            if (this.isLoaded) return;
            var self = this;
            this.isLoaded = true;

            if (global.SenseyFlow && global.SenseyFlow.UI) {
                global.SenseyFlow.UI.registerFeature('backup', function (action, payload) {
                    self.handleUIAction(action, payload);
                });
            }

            this.bindUIEvents();
        },

        /**
         * Bind UI buttons and interactions
         */
        bindUIEvents: function () {
            var self = this;

            // Delegated Delete Button on Snapshot list
            var listEl = document.getElementById('snapshot-list');
            if (listEl) {
                listEl.addEventListener('click', function (e) {
                    var delBtn = e.target.closest('.sf-snapshot-delete');
                    if (!delBtn) return;

                    var name = delBtn.getAttribute('data-name');
                    if (!name) return;

                    var projectModule = global.SenseyFlow && global.SenseyFlow.Modules && global.SenseyFlow.Modules.Project;
                    var confirmFn = (projectModule && projectModule.showConfirm) ? projectModule.showConfirm.bind(projectModule) : null;

                    if (confirmFn) {
                        confirmFn(
                            'Delete Snapshot?',
                            'Are you sure you want to permanently delete snapshot "' + name + '"?',
                            function () {
                                self.deleteSnapshot(name);
                            }
                        );
                    } else if (typeof window !== 'undefined' && window.confirm && window.confirm('Delete snapshot "' + name + '"?')) {
                        self.deleteSnapshot(name);
                    }
                });
            }
        },

        /**
         * Handle actions dispatched from UI action router
         */
        handleUIAction: function (action, payload) {
            payload = payload || {};
            switch (action) {
                case 'createSnapshot':
                case 'snapshot':
                    this.createSnapshot();
                    break;
                case 'listSnapshots':
                case 'list':
                    this.listSnapshots();
                    break;
                case 'openLocation':
                case 'openFolder':
                    this.openLocation();
                    break;
                case 'deleteSnapshot':
                case 'delete':
                    var name = payload.name || payload.filename;
                    if (name) {
                        this.deleteSnapshot(name);
                    }
                    break;
                default:
                    console.warn('[SenseyFlow.Modules.Backup] Unhandled action:', action);
                    break;
            }
        },

        /**
         * Create a new project snapshot copy
         */
        createSnapshot: function () {
            var bridge = global.SenseyFlow.Bridge;
            var notifications = global.SenseyFlow.Notifications;
            var self = this;

            if (!bridge) {
                if (notifications) notifications.error('Host bridge unavailable.');
                return;
            }

            bridge.callHost('backup', 'createSnapshot')
                .then(function (res) {
                    if (res && res.success) {
                        if (notifications) {
                            notifications.success(res.message || 'Snapshot created successfully.');
                        }
                        self.listSnapshots();
                    } else {
                        if (notifications) {
                            notifications.error((res && res.message) ? res.message : 'Failed to create snapshot.');
                        }
                    }
                })
                .catch(function (err) {
                    if (notifications) {
                        notifications.error('Error creating snapshot: ' + (err.message || err));
                    }
                });
        },

        /**
         * Fetch and render list of project snapshots
         */
        listSnapshots: function () {
            var bridge = global.SenseyFlow.Bridge;
            var self = this;
            var listEl = document.getElementById('snapshot-list');

            if (!bridge || !listEl) return;

            bridge.callHost('backup', 'listSnapshots')
                .then(function (res) {
                    if (res && res.success && res.data) {
                        var isSaved = res.data.isSaved;
                        var snapshots = res.data.snapshots || [];

                        if (!isSaved) {
                            listEl.innerHTML = '<div style="font-size: 10px; color: var(--sf-text-muted); text-align: center; padding: 8px;">Project not saved. Save project to enable snapshots.</div>';
                            return;
                        }

                        if (snapshots.length === 0) {
                            listEl.innerHTML = '<div style="font-size: 10px; color: var(--sf-text-muted); text-align: center; padding: 8px;">No snapshots created yet.</div>';
                            return;
                        }

                        var html = '';
                        for (var i = 0; i < snapshots.length; i++) {
                            var s = snapshots[i];
                            var dateStr = '';
                            if (s.modified) {
                                try {
                                    var d = new Date(s.modified);
                                    dateStr = d.toLocaleDateString() + ' ' + d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
                                } catch (e) {
                                    dateStr = '';
                                }
                            }
                            var meta = (s.sizeFormatted || '') + (dateStr ? (' • ' + dateStr) : '');

                            html += '<div class="sf-snapshot-item" data-name="' + self.escapeHtml(s.name) + '">';
                            html += '  <div class="sf-snapshot-info">';
                            html += '    <div class="sf-snapshot-name" title="' + self.escapeHtml(s.name) + '">' + self.escapeHtml(s.name) + '</div>';
                            html += '    <div class="sf-snapshot-meta">' + self.escapeHtml(meta) + '</div>';
                            html += '  </div>';
                            html += '  <div class="sf-snapshot-actions">';
                            html += '    <button type="button" class="sf-btn sf-btn-icon sf-snapshot-delete" title="Delete Snapshot" data-name="' + self.escapeHtml(s.name) + '">';
                            html += '      <svg width="10" height="10" viewBox="0 0 24 24" fill="currentColor"><path d="M6 19c0 1.1.9 2 2 2h8c1.1 0 2-.9 2-2V7H6v12zM19 4h-3.5l-1-1h-5l-1 1H5v2h14V4z"/></svg>';
                            html += '    </button>';
                            html += '  </div>';
                            html += '</div>';
                        }
                        listEl.innerHTML = html;
                    }
                })
                .catch(function (err) {
                    console.warn('[SenseyFlow.Modules.Backup] Error fetching snapshots:', err);
                });
        },

        /**
         * Open snapshots folder in Windows Explorer
         */
        openLocation: function () {
            var bridge = global.SenseyFlow.Bridge;
            var notifications = global.SenseyFlow.Notifications;

            if (!bridge) {
                if (notifications) notifications.error('Host bridge unavailable.');
                return;
            }

            bridge.callHost('backup', 'openLocation')
                .then(function (res) {
                    if (res && res.success) {
                        if (notifications) {
                            notifications.info('Opened snapshots folder.');
                        }
                    } else {
                        if (notifications) {
                            notifications.error((res && res.message) ? res.message : 'Could not open folder.');
                        }
                    }
                })
                .catch(function (err) {
                    if (notifications) {
                        notifications.error('Error opening location: ' + (err.message || err));
                    }
                });
        },

        /**
         * Delete snapshot by name
         * @param {string} name
         */
        deleteSnapshot: function (name) {
            var bridge = global.SenseyFlow.Bridge;
            var notifications = global.SenseyFlow.Notifications;
            var self = this;

            if (!bridge) {
                if (notifications) notifications.error('Host bridge unavailable.');
                return;
            }

            bridge.callHost('backup', 'deleteSnapshot', { name: name, filename: name })
                .then(function (res) {
                    if (res && res.success) {
                        if (notifications) {
                            notifications.success('Snapshot deleted.');
                        }
                        self.listSnapshots();
                    } else {
                        if (notifications) {
                            notifications.error((res && res.message) ? res.message : 'Failed to delete snapshot.');
                        }
                    }
                })
                .catch(function (err) {
                    if (notifications) {
                        notifications.error('Error deleting snapshot: ' + (err.message || err));
                    }
                });
        },

        /**
         * Escape HTML string helper
         */
        escapeHtml: function (str) {
            if (!str) return '';
            return String(str)
                .replace(/&/g, '&amp;')
                .replace(/</g, '&lt;')
                .replace(/>/g, '&gt;')
                .replace(/"/g, '&quot;');
        }
    };

    global.SenseyFlow = global.SenseyFlow || {};
    global.SenseyFlow.Modules = global.SenseyFlow.Modules || {};
    global.SenseyFlow.Modules.Backup = Backup;

    if (typeof module !== 'undefined' && module.exports) {
        module.exports = Backup;
    }
})(typeof window !== 'undefined' ? window : this);
