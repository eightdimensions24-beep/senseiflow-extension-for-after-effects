/**
 * SenseyFlow Feature Router - Backup & Snapshot Tools
 * @module SenseyFlowHost.Features.BackupTools
 * 
 * STEP 13: Local Project Snapshot System:
 * - Creates independent timestamped .aep copies in "SenseyFlow_Snapshots"
 * - Preserves active working project without switching active file (never uses destructive saveAs)
 * - Snapshot browser: listing, opening location in Explorer, deleting with safety guards
 * - Offline only, zero cloud/remote transmission
 */

(function (global) {
    'use strict';

    global.SenseyFlowHost = global.SenseyFlowHost || {};
    var Host = global.SenseyFlowHost;

    /**
     * Pad number with leading zero
     * @param {number} n 
     * @returns {string}
     */
    function padZero(n) {
        return n < 10 ? '0' + n : String(n);
    }

    /**
     * Format current date as YYYY-MM-DD_HH-MM-SS
     * @returns {string}
     */
    function getTimestampString() {
        var d = new Date();
        var yyyy = d.getFullYear();
        var mm = padZero(d.getMonth() + 1);
        var dd = padZero(d.getDate());
        var hh = padZero(d.getHours());
        var min = padZero(d.getMinutes());
        var ss = padZero(d.getSeconds());
        return yyyy + '-' + mm + '-' + dd + '_' + hh + '-' + min + '-' + ss;
    }

    /**
     * Get or create the dedicated snapshots folder alongside the project file
     * @returns {Folder|null}
     */
    function getSnapshotsFolder() {
        if (!app.project || !app.project.file) return null;
        var projDir = app.project.file.parent;
        if (!projDir || !projDir.exists) return null;

        var snapshotsDir = new Folder(projDir.fsName + '/SenseyFlow_Snapshots');
        if (!snapshotsDir.exists) {
            snapshotsDir.create();
        }
        return snapshotsDir;
    }

    /**
     * 1. CREATE LOCAL SNAPSHOT
     */
    function executeCreateSnapshot() {
        if (!app.project) {
            return Host.error('No project currently open.', 'NO_PROJECT');
        }

        if (!app.project.file || !app.project.file.exists) {
            return Host.error('Please save your project first before creating a snapshot.', 'PROJECT_NOT_SAVED');
        }

        var sourceFile = app.project.file;
        var snapshotsFolder = getSnapshotsFolder();
        if (!snapshotsFolder || !snapshotsFolder.exists) {
            return Host.error('Could not create or access the snapshots folder.', 'FOLDER_CREATION_FAILED');
        }

        try {
            // If project has unsaved changes, save to active file first so snapshot is complete
            if (app.project.dirty) {
                app.project.save(sourceFile);
            }

            var baseName = sourceFile.name;
            var dotIdx = baseName.lastIndexOf('.');
            var cleanName = (dotIdx !== -1) ? baseName.substring(0, dotIdx) : baseName;

            var timestamp = getTimestampString();
            var targetName = cleanName + '_SF_Snapshot_' + timestamp + '.aep';
            var targetFile = new File(snapshotsFolder.fsName + '/' + targetName);

            // Avoid collision
            var counter = 2;
            while (targetFile.exists && counter < 10000) {
                targetName = cleanName + '_SF_Snapshot_' + timestamp + '_' + counter + '.aep';
                targetFile = new File(snapshotsFolder.fsName + '/' + targetName);
                counter++;
            }

            // Copy file bit-for-bit. Keeps app.project pointing to original active file!
            var copied = sourceFile.copy(targetFile);
            if (!copied || !targetFile.exists) {
                return Host.error('Failed to copy project file to snapshot destination.', 'COPY_FAILED');
            }

            var sizeMB = (targetFile.length / 1024 / 1024).toFixed(2);
            return Host.success('Snapshot created: ' + targetName + ' (' + sizeMB + ' MB).', {
                snapshotName: targetName,
                snapshotPath: targetFile.fsName,
                sizeBytes: targetFile.length,
                sizeFormatted: sizeMB + ' MB',
                created: timestamp
            });
        } catch (err) {
            return Host.error('Failed to create snapshot: ' + err.message, err.toString());
        }
    }

    /**
     * 2. LIST SNAPSHOTS
     */
    function executeListSnapshots() {
        if (!app.project || !app.project.file) {
            return Host.success('Project not saved yet. No snapshots folder.', {
                snapshots: [],
                isSaved: false
            });
        }

        var snapshotsFolder = getSnapshotsFolder();
        if (!snapshotsFolder || !snapshotsFolder.exists) {
            return Host.success('No snapshots directory exists yet.', {
                snapshots: [],
                isSaved: true
            });
        }

        try {
            var files = snapshotsFolder.getFiles('*.aep');
            var list = [];

            if (files && files.length > 0) {
                for (var i = 0; i < files.length; i++) {
                    var f = files[i];
                    if (f instanceof File && f.exists) {
                        var modDate = '';
                        try {
                            modDate = f.modified ? f.modified.toLocaleString() : '';
                        } catch (eDate) {}

                        var sizeMB = (f.length / 1024 / 1024).toFixed(2);
                        list.push({
                            name: f.name,
                            path: f.fsName,
                            size: f.length,
                            sizeFormatted: sizeMB + ' MB',
                            modified: modDate
                        });
                    }
                }
            }

            // Sort newest first by name or date
            list.sort(function (a, b) {
                return b.name.localeCompare(a.name);
            });

            return Host.success('Retrieved ' + list.length + ' snapshot(s).', {
                snapshots: list,
                folderPath: snapshotsFolder.fsName,
                isSaved: true
            });
        } catch (err) {
            return Host.error('Failed to list snapshots: ' + err.message, err.toString());
        }
    }

    /**
     * 3. OPEN SNAPSHOT LOCATION IN EXPLORER
     */
    function executeOpenSnapshotLocation() {
        if (!app.project || !app.project.file) {
            return Host.error('Project not saved. Cannot open snapshot location.', 'PROJECT_NOT_SAVED');
        }

        var snapshotsFolder = getSnapshotsFolder();
        if (!snapshotsFolder || !snapshotsFolder.exists) {
            return Host.error('Snapshots folder does not exist yet.', 'FOLDER_NOT_FOUND');
        }

        try {
            snapshotsFolder.execute();
            return Host.success('Opened snapshot directory.', { path: snapshotsFolder.fsName });
        } catch (err) {
            return Host.error('Failed to open snapshot folder: ' + err.message, err.toString());
        }
    }

    /**
     * 4. DELETE SNAPSHOT
     */
    function executeDeleteSnapshot(params) {
        if (!params || !params.name) {
            return Host.error('Missing snapshot filename.', 'MISSING_FILENAME');
        }

        var snapshotsFolder = getSnapshotsFolder();
        if (!snapshotsFolder || !snapshotsFolder.exists) {
            return Host.error('Snapshots directory does not exist.', 'FOLDER_NOT_FOUND');
        }

        try {
            var targetFile = new File(snapshotsFolder.fsName + '/' + params.name);
            if (!targetFile.exists) {
                return Host.error('Snapshot file "' + params.name + '" not found.', 'FILE_NOT_FOUND');
            }

            var removed = targetFile.remove();
            if (removed) {
                return Host.success('Deleted snapshot: ' + params.name, { deletedName: params.name });
            } else {
                return Host.error('Could not delete snapshot file.', 'DELETE_FAILED');
            }
        } catch (err) {
            return Host.error('Failed to delete snapshot: ' + err.message, err.toString());
        }
    }

    /**
     * Feature Router
     */
    function handleAction(action, params) {
        params = params || {};
        switch (action) {
            case 'ping':
                return Host.success('Backup Tools router ready.', { feature: 'backup', status: 'ready' });

            case 'createSnapshot':
            case 'snapshot':
            case 'backupProject':
                return executeCreateSnapshot();

            case 'listSnapshots':
            case 'list':
                return executeListSnapshots();

            case 'openLocation':
            case 'openFolder':
                return executeOpenSnapshotLocation();

            case 'deleteSnapshot':
            case 'delete':
                return executeDeleteSnapshot(params);

            default:
                return Host.error('Action "' + action + '" is not implemented for Backup Tools.', 'ACTION_NOT_IMPLEMENTED');
        }
    }

    Host.registerFeature('backup', handleAction);
})($.global);
