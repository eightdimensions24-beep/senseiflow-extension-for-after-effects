/**
 * SenseiFlow - Automated Visual QA Scene Generator
 * Run this script in Adobe After Effects (File > Scripts > Run Script File...)
 * 
 * Builds an automated test environment containing 5 specialized test compositions:
 * 1. SF_QA_Circle_and_Arc: 6 color-coded layers for radial & arc distribution
 * 2. SF_QA_3D_Cylinder_Carousel: 8 3D numbered cards for cylinder axial orientation & 3D carousel
 * 3. SF_QA_Grid_Spiral: 9 layers testing uneven grid balancing & Archimedean spiral
 * 4. SF_QA_Reactor_Parenting: Target layers with existing parents, rotations, and keyframes
 * 5. SF_QA_Fibonacci_Sphere: 20 3D layers verifying uniform spherical distribution
 */

(function () {
    'use strict';

    if (!app.project) {
        app.newProject();
    }

    var proj = app.project;
    var FOLDER_NAME = 'SenseiFlow QA Test Scenes';

    app.beginUndoGroup('SenseiFlow - Generate Visual QA Scene');
    try {
        // Create QA folder in Project panel
        var qaFolder = null;
        for (var f = 1; f <= proj.numItems; f++) {
            if (proj.item(f) instanceof FolderItem && proj.item(f).name === FOLDER_NAME) {
                qaFolder = proj.item(f);
                break;
            }
        }
        if (!qaFolder) {
            qaFolder = proj.items.addFolder(FOLDER_NAME);
        }

        var compWidth = 1920;
        var compHeight = 1080;
        var compFps = 24;
        var compDuration = 10;
        var pixelAspect = 1.0;

        // Palette of distinct colors for visual QA
        var palette = [
            [0.95, 0.26, 0.21], // Red
            [0.13, 0.59, 0.95], // Blue
            [0.30, 0.69, 0.31], // Green
            [1.00, 0.76, 0.03], // Amber
            [0.61, 0.15, 0.69], // Purple
            [0.00, 0.74, 0.83], // Cyan
            [1.00, 0.34, 0.13], // Deep Orange
            [0.91, 0.12, 0.39], // Pink
            [0.40, 0.23, 0.72]  // Deep Purple
        ];

        // =====================================================================
        // TEST COMP 1: Circle and Arc
        // =====================================================================
        var comp1 = proj.items.addComp('SF_QA_1_Circle_and_Arc', compWidth, compHeight, pixelAspect, compDuration, compFps);
        comp1.parentFolder = qaFolder;

        var numC = 6;
        for (var c = numC; c >= 1; c--) {
            var col = palette[(c - 1) % palette.length];
            var sol = comp1.layers.addSolid(col, 'Circle_Item_' + c, 120, 120, pixelAspect);
            sol.property('ADBE Transform Group').property('ADBE Position').setValue([compWidth / 2 + (c - 3.5) * 140, compHeight / 2]);
        }

        // =====================================================================
        // TEST COMP 2: 3D Cylinder and 3D Carousel
        // =====================================================================
        var comp2 = proj.items.addComp('SF_QA_2_3D_Cylinder_and_Carousel', compWidth, compHeight, pixelAspect, compDuration, compFps);
        comp2.parentFolder = qaFolder;

        // Add 3D camera and ambient light for spatial depth visualization
        var cam = comp2.layers.addCamera('QA Camera', [compWidth / 2, compHeight / 2]);
        cam.property('ADBE Transform Group').property('ADBE Position').setValue([compWidth / 2, compHeight / 2 - 300, -1800]);
        cam.property('ADBE Transform Group').property('ADBE Point of Interest').setValue([compWidth / 2, compHeight / 2, 0]);

        var numCyl = 8;
        for (var y = numCyl; y >= 1; y--) {
            var colY = palette[(y - 1) % palette.length];
            var solY = comp2.layers.addSolid(colY, 'Cylinder_Card_' + y, 160, 220, pixelAspect);
            solY.threeDLayer = true;
            solY.property('ADBE Transform Group').property('ADBE Position').setValue([
                compWidth / 2 + Math.sin(y * 0.785) * 450,
                compHeight / 2 + (y - 4.5) * 60,
                Math.cos(y * 0.785) * 450
            ]);
        }

        // =====================================================================
        // TEST COMP 3: Grid and Spiral (Uneven 9 layers)
        // =====================================================================
        var comp3 = proj.items.addComp('SF_QA_3_Grid_and_Spiral', compWidth, compHeight, pixelAspect, compDuration, compFps);
        comp3.parentFolder = qaFolder;

        var numG = 9;
        for (var g = numG; g >= 1; g--) {
            var colG = palette[(g - 1) % palette.length];
            var solG = comp3.layers.addSolid(colG, 'Grid_Spiral_' + g, 100, 100, pixelAspect);
            solG.property('ADBE Transform Group').property('ADBE Position').setValue([
                compWidth / 2 + (g % 3 - 1) * 160,
                compHeight / 2 + (Math.floor(g / 3) - 1) * 160
            ]);
        }

        // =====================================================================
        // TEST COMP 4: Reactor & Parented Layers
        // =====================================================================
        var comp4 = proj.items.addComp('SF_QA_4_Reactor_Parenting', compWidth, compHeight, pixelAspect, compDuration, compFps);
        comp4.parentFolder = qaFolder;

        // Group null with rotation and scale to test parent coordinate transformations
        var groupNull = comp4.layers.addNull();
        groupNull.name = 'Test_Rotated_Parent_Null';
        groupNull.property('ADBE Transform Group').property('ADBE Position').setValue([compWidth / 2 - 200, compHeight / 2]);
        groupNull.property('ADBE Transform Group').property('ADBE Rotate Z').setValue(35); // 35 deg rotation
        groupNull.property('ADBE Transform Group').property('ADBE Scale').setValue([120, 120, 100]);

        // Child 1 parented to rotated null
        var child1 = comp4.layers.addSolid(palette[0], 'Child_Parented_1', 120, 120, pixelAspect);
        child1.parent = groupNull;
        child1.property('ADBE Transform Group').property('ADBE Position').setValue([-100, -50]);

        // Child 2 parented to rotated null
        var child2 = comp4.layers.addSolid(palette[1], 'Child_Parented_2', 120, 120, pixelAspect);
        child2.parent = groupNull;
        child2.property('ADBE Transform Group').property('ADBE Position').setValue([100, 50]);

        // Free unparented layer 3
        var freeLayer1 = comp4.layers.addSolid(palette[2], 'Free_Layer_1', 120, 120, pixelAspect);
        freeLayer1.property('ADBE Transform Group').property('ADBE Position').setValue([compWidth / 2 + 200, compHeight / 2 - 100]);

        // Animated unparented layer 4 (with keyframes)
        var freeLayer2 = comp4.layers.addSolid(palette[3], 'Animated_Layer_Keyframed', 120, 120, pixelAspect);
        var posProp = freeLayer2.property('ADBE Transform Group').property('ADBE Position');
        posProp.setValueAtTime(0, [compWidth / 2 + 200, compHeight / 2 + 100]);
        posProp.setValueAtTime(3, [compWidth / 2 + 350, compHeight / 2 + 200]);

        // =====================================================================
        // TEST COMP 5: Fibonacci Sphere (20 3D layers)
        // =====================================================================
        var comp5 = proj.items.addComp('SF_QA_5_Fibonacci_Sphere', compWidth, compHeight, pixelAspect, compDuration, compFps);
        comp5.parentFolder = qaFolder;

        var cam5 = comp5.layers.addCamera('Sphere Camera', [compWidth / 2, compHeight / 2]);
        cam5.property('ADBE Transform Group').property('ADBE Position').setValue([compWidth / 2, compHeight / 2, -1600]);

        var numSph = 20;
        for (var s = numSph; s >= 1; s--) {
            var colS = palette[(s - 1) % palette.length];
            var solS = comp5.layers.addSolid(colS, 'Sphere_Card_' + s, 80, 80, pixelAspect);
            solS.threeDLayer = true;
            solS.property('ADBE Transform Group').property('ADBE Position').setValue([compWidth / 2, compHeight / 2, 0]);
        }

        // =====================================================================
        // TEST COMP 6: Quick Layers Timing Test (0s-4s, 3s-8s, 6s-10s)
        // =====================================================================
        var comp6 = proj.items.addComp('SF_QA_6_Quick_Layers_Timing', compWidth, compHeight, pixelAspect, compDuration, compFps);
        comp6.parentFolder = qaFolder;

        var layA = comp6.layers.addSolid(palette[0], 'Source_Layer_A_0to4s', 300, 200, pixelAspect, compDuration);
        layA.startTime = 0; layA.inPoint = 0; layA.outPoint = 4.0;

        var layB = comp6.layers.addSolid(palette[1], 'Source_Layer_B_3to8s', 300, 200, pixelAspect, compDuration);
        layB.startTime = 3.0; layB.inPoint = 3.0; layB.outPoint = 8.0;

        var layC = comp6.layers.addSolid(palette[2], 'Source_Layer_C_6to10s', 300, 200, pixelAspect, compDuration);
        layC.startTime = 6.0; layC.inPoint = 6.0; layC.outPoint = 10.0;

        // =====================================================================
        // TEST COMP 7: Camera + Null Framing Preservation Test
        // =====================================================================
        var comp7 = proj.items.addComp('SF_QA_7_Camera_Null_Preservation', compWidth, compHeight, pixelAspect, compDuration, compFps);
        comp7.parentFolder = qaFolder;

        for (var k = 1; k <= 5; k++) {
            var sol3D = comp7.layers.addSolid(palette[k % palette.length], '3D_Layer_Depth_' + (k * 200), 200, 200, pixelAspect, compDuration);
            sol3D.threeDLayer = true;
            sol3D.property('ADBE Transform Group').property('ADBE Position').setValue([
                compWidth / 2 + (k - 3) * 220,
                compHeight / 2,
                (k - 3) * 200
            ]);
        }

        // Open Comp 1 by default
        comp1.openInViewer();

        alert('SenseiFlow QA Scenes successfully generated!\n7 test compositions created in "' + FOLDER_NAME + '".');
    } catch (err) {
        alert('Failed to generate QA scene: ' + err.toString());
    } finally {
        app.endUndoGroup();
    }
})();
