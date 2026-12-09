/**
 * SenseyFlow Frontend Module - Project Organizer & System Utilities
 * @namespace SenseyFlow.Modules.Project
 * 
 * STEP 13: Project Management & System Tools:
 * - Real Project Bin Organization (01_COMPS, 02_PRECOMPS, 03_FOOTAGE, 04_IMAGES, 05_AUDIO, 06_SOLIDS)
 * - Category filter checkboxes for targeted organization
 * - Comprehensive Project & Active Comp Statistics
 * - Native AE Layer Label Colors (1 to 16) with locked layer skipping
 * - Native AE Cache Purging (Image, Undo, Memory, Purge All) with confirmation modals
 * - System Storage status querying
 */
(function (global) {
    'use strict';

    var Project = {
        id: 'project',
        name: 'Project Tools',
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
                global.SenseyFlow.UI.registerFeature('project', function (action, payload) {
                    self.handleUIAction(action, payload);
                });
                global.SenseyFlow.UI.registerFeature('layer', function (action, payload) {
                    self.handleUIAction(action, payload);
                });
                global.SenseyFlow.UI.registerFeature('system', function (action, payload) {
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

            // Stats Mode Switch (CURRENT COMP vs PROJECT)
            var btnModeComp = document.getElementById('btn-stats-mode-comp');
            var btnModeProj = document.getElementById('btn-stats-mode-proj');

            if (btnModeComp) {
                btnModeComp.addEventListener('click', function () {
                    self.setStatsMode('comp');
                });
            }
            if (btnModeProj) {
                btnModeProj.addEventListener('click', function () {
                    self.setStatsMode('project');
                });
            }

            // Project Stats Refresh Buttons (local query, not handled by data-feature)
            var btnRefreshStats = document.getElementById('btn-refresh-stats');
            if (btnRefreshStats) {
                btnRefreshStats.addEventListener('click', function () {
                    self.refreshStats();
                });
            }

            var btnRefreshStatsCard = document.getElementById('btn-refresh-stats-card');
            if (btnRefreshStatsCard) {
                btnRefreshStatsCard.addEventListener('click', function () {
                    self.refreshStats();
                });
            }
        },

        /**
         * Delete genuinely unused project items with user confirmation
         */
        deleteUnusedFiles: function () {
            var bridge = global.SenseyFlow && global.SenseyFlow.Bridge;
            var notifications = global.SenseyFlow && global.SenseyFlow.Notifications;
            var self = this;

            if (!bridge) {
                if (notifications) notifications.error('Host bridge unavailable.');
                return;
            }

            bridge.call('project.getUnused', {}, function (res) {
                if (!res || !res.success) {
                    if (notifications) notifications.error('Could not query unused items: ' + ((res && res.message) || 'Unknown error'));
                    return;
                }

                var count = (res.data && res.data.count !== undefined) ? res.data.count : 0;
                if (count === 0) {
                    if (notifications) notifications.info('No unused project items found.');
                    return;
                }

                self.showConfirm(
                    'Delete unused project items?',
                    'Found ' + count + ' unused item(s).\nThis action cannot be easily undone.',
                    function () {
                        bridge.call('project.deleteUnused', {}, function (delRes) {
                            if (delRes && delRes.success) {
                                var removed = (delRes.data && delRes.data.deletedCount !== undefined) ? delRes.data.deletedCount : count;
                                if (notifications) notifications.success('Removed ' + removed + ' unused project item(s).');
                                self.renderProjectStats();
                            } else {
                                if (notifications) notifications.error('Failed to delete unused items: ' + ((delRes && delRes.message) || 'Unknown error'));
                            }
                        });
                    },
                    'Delete'
                );
            });
        },

        /**
         * Reusable confirmation modal dialog
         */
        showConfirm: function (title, message, onConfirm, confirmBtnLabel) {
            var modal = document.getElementById('sf-confirm-modal');
            var titleEl = document.getElementById('sf-confirm-title');
            var descEl = document.getElementById('sf-confirm-desc');
            var btnCancel = document.getElementById('btn-modal-cancel');
            var btnConfirm = document.getElementById('btn-modal-confirm');

            if (!modal || !btnCancel || !btnConfirm) {
                if (typeof window !== 'undefined' && window.confirm && window.confirm(message)) {
                    if (typeof onConfirm === 'function') onConfirm();
                }
                return;
            }

            if (titleEl) titleEl.textContent = title || 'Confirm Action';
            if (descEl) descEl.textContent = message || 'Are you sure you want to proceed?';
            if (btnConfirm) btnConfirm.textContent = confirmBtnLabel || 'Confirm';

            modal.style.display = 'flex';

            function cleanup() {
                btnCancel.removeEventListener('click', handleCancel);
                btnConfirm.removeEventListener('click', handleConfirm);
                modal.style.display = 'none';
            }

            function handleCancel() {
                cleanup();
            }

            function handleConfirm() {
                cleanup();
                if (typeof onConfirm === 'function') {
                    onConfirm();
                }
            }

            btnCancel.addEventListener('click', handleCancel);
            btnConfirm.addEventListener('click', handleConfirm);
        },

        /**
         * Save current project (Equivalent to Ctrl+S)
         */
        saveProject: function () {
            var bridge = global.SenseyFlow && global.SenseyFlow.Bridge;
            var notifications = global.SenseyFlow && global.SenseyFlow.Notifications;
            if (!bridge) {
                if (notifications) notifications.error('Host bridge unavailable.');
                return;
            }
            bridge.call('project.save', {}, function (res) {
                if (res && res.success) {
                    if (notifications) notifications.success(res.message || 'Project saved successfully.');
                } else if (res && res.message) {
                    if (notifications) {
                        if (res.warning) notifications.warning(res.message);
                        else notifications.error(res.message);
                    }
                } else {
                    if (notifications) notifications.error('Could not save project.');
                }
            });
        },

        /**
         * Trigger Collect Files in After Effects
         */
        collectFiles: function () {
            var bridge = global.SenseyFlow && global.SenseyFlow.Bridge;
            var notifications = global.SenseyFlow && global.SenseyFlow.Notifications;
            if (!bridge) {
                if (notifications) notifications.error('Host bridge unavailable.');
                return;
            }
            bridge.call('project.collect', {}, function (res) {
                if (res && res.success) {
                    if (notifications) notifications.success(res.message || 'Opened Collect Files dialog.');
                } else {
                    if (notifications) notifications.error((res && res.message) ? res.message : 'Could not trigger Collect Files.');
                }
            });
        },

        /**
         * Handle actions dispatched from UI action router
         */
        handleUIAction: function (action, payload) {
            payload = payload || {};
            var clean = String(action || '').toLowerCase().replace(/[\s\-_]/g, '');
            switch (clean) {
                case 'organize':
                case 'organizeproject':
                    this.organizeProject(payload);
                    break;
                case 'collect':
                case 'collectfiles':
                    this.collectFiles();
                    break;
                case 'save':
                case 'saveproject':
                    this.saveProject();
                    break;
                case 'deleteunused':
                case 'deleteunusedfiles':
                case 'deleteunuseditems':
                    this.deleteUnusedFiles();
                    break;
                case 'purge':
                    var pop = document.getElementById('popover-purge');
                    if (pop) pop.classList.remove('open');
                    var target = payload.target || 'memory';
                    if (target === 'all') {
                        var self = this;
                        this.showConfirm(
                            'Purge All Caches?',
                            'This will clear all memory and disk caches. Cached frames will need to be re-rendered. Proceed?',
                            function () {
                                self.purge('all');
                            }
                        );
                    } else {
                        this.purge(target);
                    }
                    break;
                default:
                    break;
            }
        },


        /**
         * Organize project assets into structured standard folders
         */
        organizeProject: function (options) {
            var bridge = global.SenseyFlow.Bridge;
            var notifications = global.SenseyFlow.Notifications;

            if (!bridge) {
                if (notifications) notifications.error('Host bridge unavailable.');
                return;
            }

            var categories = {
                comps: document.getElementById('org-comps') ? document.getElementById('org-comps').checked : true,
                precomps: document.getElementById('org-precomps') ? document.getElementById('org-precomps').checked : true,
                footage: document.getElementById('org-footage') ? document.getElementById('org-footage').checked : true,
                images: document.getElementById('org-images') ? document.getElementById('org-images').checked : true,
                audio: document.getElementById('org-audio') ? document.getElementById('org-audio').checked : true,
                solids: document.getElementById('org-solids') ? document.getElementById('org-solids').checked : true
            };

            if (options && typeof options === 'object') {
                for (var key in options) {
                    if (options.hasOwnProperty(key)) {
                        categories[key] = options[key];
                    }
                }
            }

            bridge.callHost('project', 'organize', categories)
                .then(function (res) {
                    if (res && res.success) {
                        if (notifications) {
                            notifications.success(res.message || 'Project organized successfully.');
                        }
                    } else {
                        if (notifications) {
                            notifications.error((res && res.message) ? res.message : 'Failed to organize project.');
                        }
                    }
                })
                .catch(function (err) {
                    if (notifications) {
                        notifications.error('Error organizing project: ' + (err.message || err));
                    }
                });
        },

        /**
         * Purge AE cache targets
         * @param {string} target 'image' | 'undo' | 'memory' | 'all'
         */
        purge: function (target) {
            var bridge = global.SenseyFlow.Bridge;
            var notifications = global.SenseyFlow.Notifications;

            if (!bridge) {
                if (notifications) notifications.error('Host bridge unavailable.');
                return;
            }

            bridge.callHost('project', 'purge', { target: target || 'memory' })
                .then(function (res) {
                    if (res && res.success) {
                        if (notifications) {
                            notifications.success(res.message || 'Caches purged successfully.');
                        }
                    } else {
                        if (notifications) {
                            notifications.error((res && res.message) ? res.message : 'Purge failed.');
                        }
                    }
                })
                .catch(function (err) {
                    if (notifications) {
                        notifications.error('Error purging caches: ' + (err.message || err));
                    }
                });
        },

        statsMode: 'comp',
        cachedStats: null,

        /**
         * Switch between CURRENT COMP and PROJECT mode
         * @param {string} mode 'comp' | 'project'
         */
        setStatsMode: function (mode) {
            this.statsMode = mode === 'project' ? 'project' : 'comp';
            var btnComp = document.getElementById('btn-stats-mode-comp');
            var btnProj = document.getElementById('btn-stats-mode-proj');
            var viewComp = document.getElementById('view-stats-comp');
            var viewProj = document.getElementById('view-stats-project');

            if (this.statsMode === 'project') {
                if (btnProj) btnProj.classList.add('active');
                if (btnComp) btnComp.classList.remove('active');
                if (viewProj) viewProj.style.display = '';
                if (viewComp) viewComp.style.display = 'none';

                // Scan project only when switching to Project mode if not cached
                if (!this.cachedStats || !this.cachedStats.project) {
                    this.renderProjectStats();
                } else {
                    this.updateUIWithStats(this.cachedStats);
                }
            } else {
                if (btnComp) btnComp.classList.add('active');
                if (btnProj) btnProj.classList.remove('active');
                if (viewComp) viewComp.style.display = '';
                if (viewProj) viewProj.style.display = 'none';

                if (!this.cachedStats || !this.cachedStats.comp) {
                    this.renderProjectStats();
                } else {
                    this.updateUIWithStats(this.cachedStats);
                }
            }
        },

        /**
         * Update UI stat elements from stats data
         * @param {Object} data 
         */
        updateUIWithStats: function (data) {
            if (!data) return;
            var compStats = data.comp || {};
            var projStats = data.project || {};

            function setVal(id, val) {
                var el = document.getElementById(id);
                if (el) el.textContent = String(val !== undefined && val !== null ? val : '--');
            }

            var nameEl = document.getElementById('stat-comp-name');
            if (nameEl) {
                nameEl.textContent = compStats.name || (compStats.hasActiveComp ? 'Comp' : 'None');
            }

            // Comp Stats
            setVal('stat-active-layers', compStats.totalLayers || 0);
            setVal('stat-comp-layers', compStats.totalLayers || 0);
            setVal('stat-comp-solids', compStats.solidCount || 0);
            setVal('stat-comp-nulls', compStats.nullCount || 0);
            setVal('stat-comp-adj', compStats.adjustmentCount || 0);
            setVal('stat-comp-text', compStats.textCount || 0);
            setVal('stat-comp-shapes', compStats.shapeCount || 0);
            setVal('stat-comp-footage', compStats.footageCount || 0);
            setVal('stat-comp-cameras', compStats.cameraCount || 0);
            setVal('stat-comp-lights', compStats.lightCount || 0);
            setVal('stat-comp-precomps', compStats.precompCount || 0);
            setVal('stat-comp-audio', compStats.audioCount || 0);
            setVal('stat-comp-3d', compStats.threeDCount !== undefined ? compStats.threeDCount : 0);
            setVal('stat-comp-expressions', compStats.expressionsCount !== undefined ? compStats.expressionsCount : 0);

            // Project Stats
            setVal('stat-proj-comps', projStats.totalCompositions || projStats.compositions || 0);
            setVal('stat-proj-layers', projStats.totalLayers || projStats.totalProjectLayers || 0);
            setVal('stat-proj-solids', projStats.totalSolids || projStats.solids || 0);
            setVal('stat-proj-nulls', projStats.totalNulls || 0);
            setVal('stat-proj-adj', projStats.totalAdjustmentLayers || 0);
            setVal('stat-proj-text', projStats.totalTextLayers || 0);
            setVal('stat-proj-shapes', projStats.totalShapeLayers || 0);
            setVal('stat-proj-cameras', projStats.totalCameras || 0);
            setVal('stat-proj-lights', projStats.totalLights || 0);
            setVal('stat-proj-precomps', projStats.totalPrecomps || projStats.precomps || 0);
            setVal('stat-proj-footage', projStats.footageCount || projStats.footage || 0);
            setVal('stat-proj-images', projStats.totalStillImages || projStats.images || 0);
            setVal('stat-proj-videos', projStats.totalVideos || projStats.videos || 0);
            setVal('stat-proj-audio', projStats.totalAudio || projStats.audio || 0);
            setVal('stat-proj-used', projStats.totalUsedItems || 0);
            setVal('stat-proj-unused', projStats.totalUnusedItems || 0);
            setVal('stat-proj-size', projStats.projectSize || '--');
            setVal('stat-proj-missing', projStats.missingFootageCount || 0);
        },

        /**
         * Query AE Project & Comp statistics and update UI
         */
        renderProjectStats: function () {
            var self = this;
            var bridge = global.SenseyFlow.Bridge;
            var notifications = global.SenseyFlow.Notifications;
            if (!bridge) return;

            bridge.callHost('project', 'getStats', {})
                .then(function (res) {
                    if (res && res.success && res.data) {
                        self.cachedStats = res.data;
                        self.updateUIWithStats(res.data);
                        if (notifications) {
                            notifications.success('Project statistics updated.');
                        }
                    }
                })
                .catch(function (err) {
                    if (notifications) notifications.error('Failed to update stats: ' + (err.message || err));
                });
        },

        /**
         * Query AE Project & Comp statistics
         */
        refreshStats: function (callback) {
            var self = this;
            var bridge = global.SenseyFlow.Bridge;
            var notifications = global.SenseyFlow.Notifications;
            if (!bridge) {
                if (callback) callback({ success: false, message: 'Bridge unavailable' });
                return;
            }

            self.cachedStats = null;
            bridge.callHost('project', 'getStats', {})
                .then(function (res) {
                    if (res && res.success && res.data) {
                        self.cachedStats = res.data;
                        self.updateUIWithStats(res.data);
                        if (notifications) {
                            notifications.success('Project statistics refreshed.');
                        }
                    }
                    if (callback) callback(res);
                })
                .catch(function (err) {
                    if (notifications) notifications.error('Failed to refresh stats.');
                    if (callback) callback({ success: false, error: err });
                });
        },

        /**
         * Query storage metrics (legacy compatibility)
         */
        refreshStorage: function (callback) {
            if (callback) callback({ success: true });
        }
    };

    global.SenseyFlow = global.SenseyFlow || {};
    global.SenseyFlow.Modules = global.SenseyFlow.Modules || {};
    global.SenseyFlow.Modules.Project = Project;

    if (typeof module !== 'undefined' && module.exports) {
        module.exports = Project;
    }
})(typeof window !== 'undefined' ? window : this);
