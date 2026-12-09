/**
 * SenseyFlow Project Status Observer
 * @namespace SenseyFlow.ProjectStatus
 * 
 * Monitors After Effects project state, active composition,
 * selected layers count, and project save status.
 */
(function (global) {
    'use strict';

    var ProjectStatus = {
        hasProject: false,
        projectName: '',
        activeCompName: null,
        selectedLayersCount: 0,

        /**
         * Initialize project status tracker
         */
        init: function () {
            // Skeleton setup ready for Step 2
        },

        /**
         * Refresh project status from host
         * @returns {Promise<Object>}
         */
        refresh: function () {
            var bridge = global.SenseyFlow.Bridge;
            var state = global.SenseyFlow.State;

            if (!bridge) {
                return Promise.resolve(this.getSummary());
            }

            return bridge.callHost('project', 'getStatus')
                .then(function (res) {
                    if (res && res.success && res.data) {
                        ProjectStatus.hasProject = Boolean(res.data.hasProject);
                        ProjectStatus.projectName = res.data.projectName || '';
                        ProjectStatus.activeCompName = res.data.activeCompName || null;
                        ProjectStatus.selectedLayersCount = res.data.selectedLayersCount || 0;

                        if (state) {
                            state.set({
                                activeComp: ProjectStatus.activeCompName,
                                selectedLayerCount: ProjectStatus.selectedLayersCount
                            });
                        }
                    }
                    return ProjectStatus.getSummary();
                })
                .catch(function () {
                    return ProjectStatus.getSummary();
                });
        },

        /**
         * Return cached summary of project status
         * @returns {Object}
         */
        getSummary: function () {
            return {
                hasProject: this.hasProject,
                projectName: this.projectName,
                activeCompName: this.activeCompName,
                selectedLayersCount: this.selectedLayersCount
            };
        }
    };

    global.SenseyFlow = global.SenseyFlow || {};
    global.SenseyFlow.ProjectStatus = ProjectStatus;

    if (typeof module !== 'undefined' && module.exports) {
        module.exports = ProjectStatus;
    }
})(typeof window !== 'undefined' ? window : this);
