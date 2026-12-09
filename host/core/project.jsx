/**
 * SenseyFlow Core Project Utilities
 * @namespace SenseyFlowHost.Core.Project
 * 
 * STEP 13: Project panel asset classification, folder structure management,
 * and comprehensive project/comp statistics calculation.
 */

(function (global) {
    'use strict';

    global.SenseyFlowHost = global.SenseyFlowHost || {};
    var Host = global.SenseyFlowHost;
    Host.Core = Host.Core || {};

    var FOLDER_NAMES = {
        COMPS: '01_COMPS',
        PRECOMPS: '02_PRECOMPS',
        FOOTAGE: '03_FOOTAGE',
        IMAGES: '04_IMAGES',
        AUDIO: '05_AUDIO',
        SOLIDS: '06_SOLIDS',
        OTHER: '12_OTHER'
    };

    var IMAGE_EXTENSIONS = {
        'png': true, 'jpg': true, 'jpeg': true, 'psd': true, 'ai': true,
        'tif': true, 'tiff': true, 'svg': true, 'gif': true, 'bmp': true, 'tga': true
    };

    var AUDIO_EXTENSIONS = {
        'mp3': true, 'wav': true, 'aac': true, 'm4a': true, 'aif': true, 'aiff': true, 'flac': true, 'ogg': true
    };

    var VIDEO_EXTENSIONS = {
        'mp4': true, 'mov': true, 'avi': true, 'mkv': true, 'm4v': true, 'webm': true, 'wmv': true, 'prproj': true
    };

    /**
     * Extract lowercase extension from filename
     * @param {string} filename 
     * @returns {string}
     */
    function getFileExtension(filename) {
        if (!filename || typeof filename !== 'string') return '';
        var lastDot = filename.lastIndexOf('.');
        if (lastDot === -1) return '';
        return filename.substring(lastDot + 1).toLowerCase();
    }

    var ProjectCore = {
        FOLDER_NAMES: FOLDER_NAMES,
        STANDARD_FOLDERS: FOLDER_NAMES,

        /**
         * Find or create a folder in the AE Project panel
         * @param {string} name 
         * @param {FolderItem} [parentFolder] 
         * @returns {FolderItem}
         */
        getOrCreateFolder: function (name, parentFolder) {
            if (!app.project) return null;
            var items = app.project.items;
            for (var i = 1; i <= items.length; i++) {
                var item = items[i];
                if (item instanceof FolderItem && item.name === name) {
                    if (!parentFolder || item.parentFolder === parentFolder) {
                        return item;
                    }
                }
            }
            var newFolder = app.project.items.addFolder(name);
            if (parentFolder) {
                newFolder.parentFolder = parentFolder;
            }
            return newFolder;
        },

        /**
         * Classify a project item into a category
         * @param {Item} item 
         * @returns {string|null} Category key or null if item should be ignored
         */
        classifyItem: function (item) {
            if (!item) return null;

            // Folders are not moved into categories (preserve user custom structures)
            if (item instanceof FolderItem) {
                return null;
            }

            // Composition classification
            if (item instanceof CompItem) {
                if (item.usedIn && item.usedIn.length > 0) {
                    return 'PRECOMPS';
                }
                return 'COMPS';
            }

            // Footage classification
            if (item instanceof FootageItem) {
                // Check if it's a solid
                if (item.mainSource instanceof SolidSource) {
                    return 'SOLIDS';
                }

                // Check file extension if item has file
                var ext = '';
                if (item.file && item.file.name) {
                    ext = getFileExtension(item.file.name);
                } else if (item.name) {
                    ext = getFileExtension(item.name);
                }

                if (ext && IMAGE_EXTENSIONS[ext]) {
                    return 'IMAGES';
                }
                if (ext && AUDIO_EXTENSIONS[ext]) {
                    return 'AUDIO';
                }
                if (ext && VIDEO_EXTENSIONS[ext]) {
                    return 'FOOTAGE';
                }

                // Check media streams
                if (item.hasAudio && !item.hasVideo) {
                    return 'AUDIO';
                }
                if (item.hasVideo && !item.hasAudio && (item.duration === 0 || item.frameDuration === 1 || (item.mainSource && item.mainSource.isStill))) {
                    return 'IMAGES';
                }
                if (item.hasVideo) {
                    return 'FOOTAGE';
                }

                return 'OTHER';
            }

            return 'OTHER';
        },

        /**
         * Check if item is already in one of our standard category folders
         * @param {Item} item 
         * @returns {boolean}
         */
        isInStandardFolder: function (item) {
            if (!item || !item.parentFolder) return false;
            var pName = item.parentFolder.name;
            for (var key in FOLDER_NAMES) {
                if (FOLDER_NAMES[key] === pName) {
                    return true;
                }
            }
            return false;
        },

        /**
         * Compute detailed statistics for active composition
         * @param {CompItem} comp 
         * @returns {Object}
         */
        getCompStats: function (comp) {
            if (!comp || !(comp instanceof CompItem)) {
                return {
                    hasActiveComp: false,
                    message: 'No active composition.'
                };
            }

            var stats = {
                hasActiveComp: true,
                name: comp.name,
                width: comp.width,
                height: comp.height,
                duration: comp.duration,
                frameRate: comp.frameRate,
                totalLayers: comp.numLayers,
                threeDCount: 0,
                textCount: 0,
                shapeCount: 0,
                nullCount: 0,
                cameraCount: 0,
                lightCount: 0,
                solidCount: 0,
                adjustmentCount: 0,
                footageCount: 0,
                precompCount: 0,
                audioCount: 0,
                expressionsCount: 0,
                animatedPropsCount: 0
            };

            for (var i = 1; i <= comp.numLayers; i++) {
                var layer = comp.layer(i);

                var isCam = (Host.Core.Layers && typeof Host.Core.Layers.isCameraLayer === 'function') ? Host.Core.Layers.isCameraLayer(layer) : ((layer.matchName === 'ADBE Camera Layer') || (typeof CameraLayer !== 'undefined' && layer instanceof CameraLayer));
                var isLight = (Host.Core.Layers && typeof Host.Core.Layers.isLightLayer === 'function') ? Host.Core.Layers.isLightLayer(layer) : ((layer.matchName === 'ADBE Light Layer') || (typeof LightLayer !== 'undefined' && layer instanceof LightLayer));
                var isText = (Host.Core.Layers && typeof Host.Core.Layers.isTextLayer === 'function') ? Host.Core.Layers.isTextLayer(layer) : ((layer.matchName === 'ADBE Text Layer') || (typeof TextLayer !== 'undefined' && layer instanceof TextLayer));
                var isShape = (Host.Core.Layers && typeof Host.Core.Layers.isShapeLayer === 'function') ? Host.Core.Layers.isShapeLayer(layer) : ((layer.matchName === 'ADBE Vector Layer') || (typeof ShapeLayer !== 'undefined' && layer instanceof ShapeLayer));

                if (layer.threeDLayer) stats.threeDCount++;
                if (isText) stats.textCount++;
                if (isShape) stats.shapeCount++;
                if (layer.nullLayer) stats.nullCount++;
                if (isCam) stats.cameraCount++;
                if (isLight) stats.lightCount++;
                if (layer.adjustmentLayer) stats.adjustmentCount++;
                if (layer.hasAudio && !layer.nullLayer && !layer.adjustmentLayer) stats.audioCount++;
                if (layer.source && (layer.source instanceof CompItem)) stats.precompCount++;
                if (layer.source && layer.source.mainSource instanceof SolidSource && !layer.nullLayer && !layer.adjustmentLayer) {
                    stats.solidCount++;
                }
                if (layer.source && !(layer.source instanceof CompItem) && !(layer.source.mainSource instanceof SolidSource) && !layer.nullLayer && !layer.adjustmentLayer) {
                    stats.footageCount++;
                }

                // Check transform properties for expressions and animation
                var transform = layer.property('ADBE Transform Group');
                if (transform) {
                    for (var p = 1; p <= transform.numProperties; p++) {
                        var prop = transform.property(p);
                        if (prop && prop.canSetExpression && prop.expressionEnabled && prop.expression !== '') {
                            stats.expressionsCount++;
                        }
                        if (prop && prop.isTimeVarying && prop.numKeys > 0) {
                            stats.animatedPropsCount++;
                        }
                    }
                }
            }

            return stats;
        },

        /**
         * Compute project-wide statistics
         * @returns {Object}
         */
        getProjectStats: function (deepScan) {
            if (!app.project) {
                return { hasProject: false, message: 'No project open.' };
            }

            var stats = {
                hasProject: true,
                projectName: app.project.file ? app.project.file.name : (app.project.items.length > 0 ? 'Untitled Project' : 'Empty Project'),
                projectPath: app.project.file ? app.project.file.fsName : null,
                projectSize: 'Unsaved',
                isSaved: Boolean(app.project.file),
                totalItems: app.project.items.length,
                compositions: 0,
                totalCompositions: 0,
                precomps: 0,
                totalPrecomps: 0,
                footage: 0,
                images: 0,
                totalStillImages: 0,
                videos: 0,
                totalVideos: 0,
                audio: 0,
                totalAudio: 0,
                solids: 0,
                totalSolids: 0,
                folders: 0,
                other: 0,
                totalProjectLayers: 0,
                totalLayers: 0,
                totalNulls: 0,
                totalAdjustmentLayers: 0,
                totalTextLayers: 0,
                totalShapeLayers: 0,
                totalCameras: 0,
                totalLights: 0,
                totalUsedItems: 0,
                totalUnusedItems: 0,
                footageCount: 0,
                missingFootageCount: 0,
                totalExpressions: 0,
                totalKeyframes: 0
            };

            if (app.project.file && app.project.file.exists) {
                try {
                    var bytes = app.project.file.length;
                    if (bytes < 1024) {
                        stats.projectSize = bytes + ' B';
                    } else if (bytes < 1024 * 1024) {
                        stats.projectSize = (bytes / 1024).toFixed(1) + ' KB';
                    } else if (bytes < 1024 * 1024 * 1024) {
                        stats.projectSize = (bytes / (1024 * 1024)).toFixed(1) + ' MB';
                    } else {
                        stats.projectSize = (bytes / (1024 * 1024 * 1024)).toFixed(2) + ' GB';
                    }
                } catch (e) {
                    stats.projectSize = 'Unknown';
                }
            }

            var items = app.project.items;
            for (var i = 1; i <= items.length; i++) {
                var item = items[i];

                if (item instanceof FolderItem) {
                    stats.folders++;
                    continue;
                }

                var isUsed = (item.usedIn && item.usedIn.length > 0);
                if (isUsed) {
                    stats.totalUsedItems++;
                } else {
                    stats.totalUnusedItems++;
                }

                if (item instanceof CompItem) {
                    stats.compositions++;
                    if (isUsed) {
                        stats.precomps++;
                    }

                    stats.totalProjectLayers += item.numLayers;

                    for (var l = 1; l <= item.numLayers; l++) {
                        var layer = item.layer(l);
                        var isCam = (Host.Core.Layers && typeof Host.Core.Layers.isCameraLayer === 'function') ? Host.Core.Layers.isCameraLayer(layer) : ((layer.matchName === 'ADBE Camera Layer') || (typeof CameraLayer !== 'undefined' && layer instanceof CameraLayer));
                        var isLight = (Host.Core.Layers && typeof Host.Core.Layers.isLightLayer === 'function') ? Host.Core.Layers.isLightLayer(layer) : ((layer.matchName === 'ADBE Light Layer') || (typeof LightLayer !== 'undefined' && layer instanceof LightLayer));
                        var isText = (Host.Core.Layers && typeof Host.Core.Layers.isTextLayer === 'function') ? Host.Core.Layers.isTextLayer(layer) : ((layer.matchName === 'ADBE Text Layer') || (typeof TextLayer !== 'undefined' && layer instanceof TextLayer));
                        var isShape = (Host.Core.Layers && typeof Host.Core.Layers.isShapeLayer === 'function') ? Host.Core.Layers.isShapeLayer(layer) : ((layer.matchName === 'ADBE Vector Layer') || (typeof ShapeLayer !== 'undefined' && layer instanceof ShapeLayer));

                        if (isText) stats.totalTextLayers++;
                        else if (isShape) stats.totalShapeLayers++;
                        else if (isCam) stats.totalCameras++;
                        else if (isLight) stats.totalLights++;
                        else if (layer.nullLayer) stats.totalNulls++;
                        else if (layer.adjustmentLayer) stats.totalAdjustmentLayers++;
                        else if (layer.source && layer.source.mainSource instanceof SolidSource) stats.totalSolids++;

                        if (deepScan) {
                            var transform = layer.property('ADBE Transform Group');
                            if (transform) {
                                for (var p = 1; p <= transform.numProperties; p++) {
                                    var prop = transform.property(p);
                                    if (prop && prop.canSetExpression && prop.expressionEnabled && prop.expression !== '') {
                                        stats.totalExpressions++;
                                    }
                                    if (prop && prop.isTimeVarying) {
                                        stats.totalKeyframes += prop.numKeys;
                                    }
                                }
                            }
                        }
                    }
                    continue;
                }

                if (item instanceof FootageItem) {
                    stats.footageCount++;
                    if (item.footageMissing) {
                        stats.missingFootageCount++;
                    }

                    if (item.mainSource instanceof SolidSource) {
                        stats.solids++;
                    } else {
                        var cat = ProjectCore.classifyItem(item);
                        if (cat === 'IMAGES') {
                            stats.images++;
                            stats.totalStillImages++;
                        } else if (cat === 'AUDIO') {
                            stats.audio++;
                            stats.totalAudio++;
                        } else if (cat === 'FOOTAGE') {
                            stats.footage++;
                            stats.videos++;
                            stats.totalVideos++;
                        } else {
                            stats.other++;
                        }
                    }
                }
            }

            stats.totalCompositions = stats.compositions;
            stats.totalPrecomps = stats.precomps;
            stats.totalLayers = stats.totalProjectLayers;

            return stats;
        }
    };

    Host.Core.Project = ProjectCore;
})($.global);
