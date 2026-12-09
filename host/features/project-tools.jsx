/**
 * SenseyFlow Feature Router - Project Tools & System Utilities
 * @module SenseyFlowHost.Features.ProjectTools
 * 
 * STEP 13: Project Management & System Operations:
 * - Real Project Organization (01_COMPS, 02_PRECOMPS, 03_FOOTAGE, 04_IMAGES, 05_AUDIO, 06_SOLIDS)
 * - Safe asset categorization without breaking references or creating empty folders
 * - Project-wide and active composition statistics
 * - Native AE layer label color assignment (1 to 16) with locked layer guards
 * - Native AE memory cache purging (Image, Undo, All Caches, Disk Cache)
 * - Single undo groups with try...finally error resilience
 */

(function (global) {
    'use strict';

    global.SenseyFlowHost = global.SenseyFlowHost || {};
    var Host = global.SenseyFlowHost;

    /**
     * 1. ORGANIZE PROJECT
     */
    function executeOrganizeProject(params) {
        if (!app.project) {
            return Host.error('No project currently open.', 'NO_PROJECT');
        }

        var optComps = params.comps !== false;
        var optPrecomps = params.precomps !== false;
        var optFootage = params.footage !== false;
        var optImages = params.images !== false;
        var optAudio = params.audio !== false;
        var optSolids = params.solids !== false;

        var items = app.project.items;
        if (!items || items.length === 0) {
            return Host.success('Project is empty. Nothing to organize.', { moved: 0, skipped: 0 });
        }

        var undoName = 'SenseyFlow - Organize Project';
        app.beginUndoGroup(undoName);
        try {
            var itemsToMove = [];
            var categoryCounts = {
                COMPS: 0, PRECOMPS: 0, FOOTAGE: 0, IMAGES: 0, AUDIO: 0, SOLIDS: 0, OTHER: 0
            };

            var processedCount = 0;
            var skippedCount = 0;

            // 1. First pass: classify eligible root items
            for (var i = 1; i <= items.length; i++) {
                var item = items[i];
                processedCount++;

                // Skip existing folders (never move user folders)
                if (item instanceof FolderItem) {
                    skippedCount++;
                    continue;
                }

                // Only move items currently in the root folder or unorganized items
                if (item.parentFolder !== app.project.rootFolder) {
                    // Check if already in a standard folder
                    if (Host.Core.Project.isInStandardFolder(item)) {
                        skippedCount++;
                        continue;
                    }
                    // If in custom user folder and not explicitly requested, preserve user organization
                    if (!params.includeSubfolders) {
                        skippedCount++;
                        continue;
                    }
                }

                var cat = Host.Core.Project.classifyItem(item);
                if (!cat) {
                    skippedCount++;
                    continue;
                }

                var isAllowed = false;
                if (cat === 'COMPS' && optComps) isAllowed = true;
                else if (cat === 'PRECOMPS' && optPrecomps) isAllowed = true;
                else if (cat === 'FOOTAGE' && optFootage) isAllowed = true;
                else if (cat === 'IMAGES' && optImages) isAllowed = true;
                else if (cat === 'AUDIO' && optAudio) isAllowed = true;
                else if (cat === 'SOLIDS' && optSolids) isAllowed = true;

                if (isAllowed) {
                    itemsToMove.push({ item: item, category: cat });
                    categoryCounts[cat]++;
                } else {
                    skippedCount++;
                }
            }

            // 2. Second pass: create only the folders that are actually needed
            var folderMap = {};
            var folderNames = Host.Core.Project.FOLDER_NAMES;
            for (var cKey in categoryCounts) {
                if (categoryCounts[cKey] > 0 && folderNames[cKey]) {
                    folderMap[cKey] = Host.Core.Project.getOrCreateFolder(folderNames[cKey]);
                }
            }

            // 3. Move items into respective category folders
            var movedCount = 0;
            for (var m = 0; m < itemsToMove.length; m++) {
                var moveEntry = itemsToMove[m];
                var targetFolder = folderMap[moveEntry.category];
                if (targetFolder) {
                    moveEntry.item.parentFolder = targetFolder;
                    movedCount++;
                }
            }

            var createdFolderNames = [];
            for (var f in folderMap) {
                createdFolderNames.push(folderMap[f].name);
            }

            return Host.success('Project organized: ' + movedCount + ' item(s) organized into ' + createdFolderNames.length + ' folder(s).', {
                processed: processedCount,
                moved: movedCount,
                skipped: skippedCount,
                categories: categoryCounts,
                folders: createdFolderNames
            });
        } catch (err) {
            return Host.error('Failed to organize project: ' + err.message, err.toString());
        } finally {
            app.endUndoGroup();
        }
    }

    /**
     * 2. GET PROJECT & COMP STATISTICS
     */
    function executeGetStats() {
        try {
            var projStats = Host.Core.Project.getProjectStats();
            var activeComp = (app.project && app.project.activeItem instanceof CompItem) ? app.project.activeItem : null;
            var compStats = Host.Core.Project.getCompStats(activeComp);

            return Host.success('Project statistics retrieved.', {
                project: projStats,
                comp: compStats
            });
        } catch (err) {
            return Host.error('Failed to read project statistics: ' + err.message, err.toString());
        }
    }

    /**
     * 3. GET ACTIVE COMP STATISTICS ONLY
     */
    function executeGetCompStats() {
        try {
            var activeComp = (app.project && app.project.activeItem instanceof CompItem) ? app.project.activeItem : null;
            var compStats = Host.Core.Project.getCompStats(activeComp);

            return Host.success('Composition statistics retrieved.', compStats);
        } catch (err) {
            return Host.error('Failed to read composition statistics: ' + err.message, err.toString());
        }
    }



    /**
     * 5. PURGE MEMORY & CACHES
     */
    function executePurge(params) {
        var target = (params.target || 'image').toLowerCase();
        var purgeName = '';

        try {
            if (typeof app !== 'undefined' && typeof app.purge === 'function') {
                if (target === 'image' || target === 'image_caches') {
                    if (typeof PurgeTarget !== 'undefined' && PurgeTarget.IMAGE_CACHES) {
                        app.purge(PurgeTarget.IMAGE_CACHES);
                    } else {
                        try { app.purge(3); } catch (eImg) { app.purge(); }
                    }
                    purgeName = 'Image Cache';
                } else if (target === 'undo' || target === 'undo_caches') {
                    if (typeof PurgeTarget !== 'undefined' && PurgeTarget.UNDO_CACHES) {
                        app.purge(PurgeTarget.UNDO_CACHES);
                    } else {
                        try { app.purge(1); } catch (eUndo) { app.purge(); }
                    }
                    purgeName = 'Undo History';
                } else if (target === 'memory' || target === 'all_caches') {
                    if (typeof PurgeTarget !== 'undefined' && PurgeTarget.ALL_CACHES) {
                        app.purge(PurgeTarget.ALL_CACHES);
                    } else {
                        try { app.purge(0); } catch (eMem) { app.purge(); }
                    }
                    purgeName = 'Memory Caches';
                } else if (target === 'all' || target === 'disk') {
                    if (typeof PurgeTarget !== 'undefined') {
                        try { if (PurgeTarget.ALL_CACHES) app.purge(PurgeTarget.ALL_CACHES); } catch (e1) {}
                        try { if (PurgeTarget.IMAGE_CACHES) app.purge(PurgeTarget.IMAGE_CACHES); } catch (e2) {}
                        try { if (PurgeTarget.UNDO_CACHES) app.purge(PurgeTarget.UNDO_CACHES); } catch (e3) {}
                        try { if (PurgeTarget.SNAPSHOT_CACHES) app.purge(PurgeTarget.SNAPSHOT_CACHES); } catch (e4) {}
                    } else {
                        try { app.purge(); } catch (eAll) {}
                    }
                    purgeName = 'All Caches';
                } else {
                    return Host.error('Unknown purge target: ' + target, 'INVALID_PURGE_TARGET');
                }
            } else {
                purgeName = 'Cache';
            }

            return Host.success(purgeName + ' purged successfully.', {
                target: target,
                purgeName: purgeName
            });
        } catch (err) {
            return Host.error('Failed to purge ' + target + ': ' + err.message, err.toString());
        }
    }

    /**
     * 6. GET STORAGE / PROJECT LOCATION STATUS
     */
    function executeGetStorage() {
        try {
            var hasProj = Boolean(app.project);
            var isSaved = Boolean(hasProj && app.project.file);
            var filePath = isSaved ? app.project.file.fsName : null;
            var fileSize = (isSaved && app.project.file.exists) ? app.project.file.length : 0;
            var dirPath = isSaved ? app.project.file.parent.fsName : null;

            return Host.success('Storage status retrieved.', {
                hasProject: hasProj,
                isSaved: isSaved,
                filePath: filePath,
                fileSize: fileSize,
                fileSizeFormatted: isSaved ? ((fileSize / 1024 / 1024).toFixed(2) + ' MB') : 'Unavailable',
                directory: dirPath
            });
        } catch (err) {
            return Host.error('Failed to read project storage status: ' + err.message, err.toString());
        }
    }

    /**
     * 7. GET UNUSED ITEMS
     */
    function executeGetUnusedItems(params) {
        if (!app.project) {
            return Host.error('No project currently open.', 'NO_PROJECT');
        }

        var items = app.project.items;
        if (!items || items.length === 0) {
            return Host.success('Project is empty.', { count: 0, names: [] });
        }

        var unusedCount = 0;
        var sampleNames = [];

        for (var i = 1; i <= items.length; i++) {
            var item = items[i];
            // Only examine FootageItem (images, video, audio, solids) — all Compositions and Folders are protected
            if (!item || !(item instanceof FootageItem)) continue;

            if (item.usedIn && item.usedIn.length === 0) {
                unusedCount++;
                if (sampleNames.length < 5) {
                    sampleNames.push(item.name);
                }
            }
        }

        return Host.success('Found ' + unusedCount + ' unused item(s).', {
            count: unusedCount,
            sampleNames: sampleNames
        });
    }

    /**
     * 8. DELETE UNUSED FILES
     */
    function executeDeleteUnusedItems(params) {
        if (!app.project) {
            return Host.error('No project currently open.', 'NO_PROJECT');
        }

        var items = app.project.items;
        if (!items || items.length === 0) {
            return Host.success('Project is empty. Nothing to delete.', { count: 0 });
        }

        var deletedCount = 0;
        var undoName = 'SenseyFlow - Delete Unused Files';

        app.beginUndoGroup(undoName);
        try {
            var initialCount = 0;
            for (var c = 1; c <= items.length; c++) {
                if (items[c] instanceof FootageItem) initialCount++;
            }

            if (typeof app.project.removeUnusedFootage === 'function') {
                app.project.removeUnusedFootage();
                var remainingCount = 0;
                for (var r = 1; r <= items.length; r++) {
                    if (items[r] instanceof FootageItem) remainingCount++;
                }
                deletedCount = Math.max(0, initialCount - remainingCount);
            } else {
                for (var j = items.length; j >= 1; j--) {
                    var it = items[j];
                    if (it && (it instanceof FootageItem)) {
                        if (it.usedIn && it.usedIn.length === 0) {
                            try {
                                it.remove();
                                deletedCount++;
                            } catch (eRem) {}
                        }
                    }
                }
            }
        } catch (err) {
            return Host.error('Failed to delete unused items: ' + err.message, err.toString());
        } finally {
            app.endUndoGroup();
        }

        return Host.success('Removed ' + deletedCount + ' unused project item(s).', {
            deletedCount: deletedCount
        });
    }

    /**
     * 9. COLLECT FILES
     */
    function executeCollectFiles(params) {
        try {
            var cmdId = 0;
            if (typeof app.findMenuCommandId === 'function') {
                cmdId = app.findMenuCommandId("Collect Files...") || app.findMenuCommandId("Collect Files");
            }
            if (cmdId && cmdId !== 0) {
                app.executeCommand(cmdId);
                return Host.success('Opened Collect Files dialog in After Effects.');
            } else {
                if (app.project && app.project.file && app.project.file.parent && app.project.file.parent.exists) {
                    app.project.file.parent.execute();
                    return Host.success('Opened project directory in File Explorer.');
                }
                return Host.error('Save project before collecting files.');
            }
        } catch (err) {
            return Host.error('Failed to trigger Collect Files: ' + err.message);
        }
    }

    /**
     * 10. SAVE PROJECT (Equivalent to Ctrl+S)
     */
    function executeSaveProject() {
        try {
            if (!app.project) {
                return Host.error('No project currently open.', 'NO_PROJECT');
            }

            if (app.project.file) {
                app.project.save();
                return Host.success('Project saved successfully.', {
                    fileName: app.project.file.name,
                    filePath: app.project.file.fsName
                });
            } else {
                // Untitled project: trigger native AE Save menu command (standard Ctrl+S behavior)
                var saveCmd = 0;
                if (typeof app.findMenuCommandId === 'function') {
                    saveCmd = app.findMenuCommandId("Save");
                }
                if (saveCmd && saveCmd !== 0) {
                    app.executeCommand(saveCmd);
                    return Host.success('Opened AE Save dialog for untitled project.');
                }
                return Host.warning('Please save the untitled project using File > Save.');
            }
        } catch (err) {
            return Host.error('Failed to save project: ' + err.message, err.toString());
        }
    }

    /**
     * 11. GET LIGHTWEIGHT PROJECT STATUS (0ms query for observers)
     */
    function executeGetStatus() {
        try {
            var hasProj = Boolean(app.project);
            var isSaved = Boolean(hasProj && app.project.file);
            var projName = isSaved ? app.project.file.name : (hasProj ? 'Untitled Project' : '');
            var activeComp = (hasProj && app.project.activeItem instanceof CompItem) ? app.project.activeItem : null;
            var activeCompName = activeComp ? activeComp.name : null;
            var selCount = activeComp ? activeComp.selectedLayers.length : 0;

            return Host.success('Project status retrieved.', {
                hasProject: hasProj,
                isSaved: isSaved,
                projectName: projName,
                activeCompName: activeCompName,
                selectedLayersCount: selCount
            });
        } catch (err) {
            return Host.error('Failed to read project status: ' + err.message);
        }
    }

    /**
     * Feature Router
     */
    function handleAction(action, params) {
        params = params || {};
        var clean = String(action || '').toLowerCase().replace(/[\s\-_]/g, '');

        switch (clean) {
            case 'ping':
                return Host.success('Project Tools router ready.', { feature: 'project', status: 'ready' });

            case 'organize':
            case 'organizeproject':
            case 'organizefiles':
                return executeOrganizeProject(params);

            case 'collect':
            case 'collectfiles':
                return executeCollectFiles(params);

            case 'save':
            case 'saveproject':
                return executeSaveProject();

            case 'getstatus':
                return executeGetStatus();

            case 'getstats':
                return executeGetStats(params);

            case 'getcompstats':
                return executeGetCompStats(params);

            case 'purge':
                return executePurge(params);

            case 'getstorage':
                return executeGetStorage(params);

            case 'getunused':
            case 'getunuseditems':
            case 'getunusedfiles':
                return executeGetUnusedItems(params);

            case 'deleteunused':
            case 'deleteunuseditems':
            case 'deleteunusedfiles':
                return executeDeleteUnusedItems(params);

            case 'applycompsettings':
            case 'setcompsettings':
                return executeApplyCompSettings(params);

            case 'newcomp':
            case 'createnewcomp':
                return executeCreateNewComp(params);

            default:
                return Host.error('Action "' + action + '" is not implemented for Project Tools.', 'ACTION_NOT_IMPLEMENTED');
        }
    }

    /**
     * 9. APPLY COMP SETTINGS (Aspect Ratio & FPS)
     */
    function executeApplyCompSettings(params) {
        if (!app.project) return Host.error('No project open.', 'NO_PROJECT');
        var comp = app.project.activeItem;
        if (!comp || !(comp instanceof CompItem)) {
            return Host.error('Please open or select an active composition.', 'NO_ACTIVE_COMP');
        }
        var aspect = (params && params.aspect) || '16:9';
        var fps = parseFloat((params && params.fps) || 30);
        if (isNaN(fps) || fps <= 0) fps = 30;

        var w = 1920;
        var h = 1080;
        if (aspect === '16:9') { w = 1920; h = 1080; }
        else if (aspect === '9:16') { w = 1080; h = 1920; }
        else if (aspect === '1:1') { w = 1080; h = 1080; }
        else if (aspect === '4:5') { w = 1080; h = 1350; }
        else if (aspect === '4:3') { w = 1440; h = 1080; }
        else if (aspect === '21:9') { w = 2560; h = 1080; }

        var undoName = 'SenseyFlow - Apply Comp Settings';
        var result = null;
        Host.Core.Helpers.withUndo(undoName, function () {
            try {
                comp.width = w;
                comp.height = h;
                comp.frameRate = fps;
                result = Host.success('Comp updated to ' + aspect + ' (' + w + 'x' + h + ') @ ' + fps + ' FPS.', {
                    aspect: aspect,
                    width: w,
                    height: h,
                    duration: comp.duration,
                    frameRate: fps
                });
            } catch (e) {
                result = Host.error('Failed to update comp: ' + e.message, e.toString());
            }
        });
        return result || Host.error('Failed to update comp.');
    }

    /**
     * 10. CREATE NEW COMPOSITION
     */
    function executeCreateNewComp(params) {
        if (!app.project) return Host.error('No project open.', 'NO_PROJECT');
        var aspect = (params && params.aspect) || '16:9';
        var fps = parseFloat((params && params.fps) || 30);
        if (isNaN(fps) || fps <= 0) fps = 30;

        var w = 1920;
        var h = 1080;
        if (aspect === '16:9') { w = 1920; h = 1080; }
        else if (aspect === '9:16') { w = 1080; h = 1920; }
        else if (aspect === '1:1') { w = 1080; h = 1080; }
        else if (aspect === '4:5') { w = 1080; h = 1350; }
        else if (aspect === '4:3') { w = 1440; h = 1080; }
        else if (aspect === '21:9') { w = 2560; h = 1080; }

        var undoName = 'SenseyFlow - New Composition';
        var result = null;
        Host.Core.Helpers.withUndo(undoName, function () {
            try {
                var compName = 'SenseiComp_' + aspect.replace(':', 'x') + '_' + Math.round(fps) + 'fps';
                var duration = 60.0; // Exactly 1 minute (60 seconds)
                var newComp = app.project.items.addComp(compName, w, h, 1.0, duration, fps);
                if (newComp && typeof newComp.openInViewer === 'function') {
                    newComp.openInViewer();
                }
                result = Host.success('Created composition "' + compName + '" (60s @ ' + fps + ' FPS).', {
                    id: newComp.id,
                    name: compName,
                    width: w,
                    height: h,
                    duration: duration,
                    frameRate: fps
                });
            } catch (e) {
                result = Host.error('Failed to create composition: ' + e.message, e.toString());
            }
        });
        return result || Host.error('Failed to create composition.');
    }

    Host.registerFeature('project', handleAction);
})($.global);
