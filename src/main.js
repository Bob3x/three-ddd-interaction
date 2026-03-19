import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";

// The stage
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x1b1f24);

// The camera
const camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 1000);
camera.position.set(2, 2, 5);

// The renderer
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.setSize(window.innerWidth, window.innerHeight);
document.body.appendChild(renderer.domElement);

// The lights
const ambientLight = new THREE.AmbientLight(0xffffff, 0.5);
scene.add(ambientLight);

const sunLight = new THREE.DirectionalLight(0xffffff, 1);
sunLight.position.set(5, 10, 7.5);
scene.add(sunLight);

const fillLight = new THREE.HemisphereLight(0xffffff, 0x333333, 0.7);
scene.add(fillLight);

const gridHelper = new THREE.GridHelper(10, 10, 0x5e6b7a, 0x37414c);
scene.add(gridHelper);

const axesHelper = new THREE.AxesHelper(1.5);
scene.add(axesHelper);

// The mouse controls
const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;

// Load the 3D model
const loader = new GLTFLoader();
const modelUrl = `${import.meta.env.BASE_URL}models/chair.glb`;

function countRenderables(root) {
    let count = 0;
    root.traverse((obj) => {
        if (obj.isMesh || obj.isLine || obj.isPoints) {
            count += 1;
        }
    });
    return count;
}

function pickBestScene(gltf) {
    const scenes = gltf.scenes && gltf.scenes.length ? gltf.scenes : [gltf.scene];
    let bestScene = scenes[0];
    let bestCount = -1;

    scenes.forEach((sceneCandidate, idx) => {
        const renderableCount = countRenderables(sceneCandidate);
        console.log(`Scene ${idx} renderables: ${renderableCount}`);
        if (renderableCount > bestCount) {
            bestCount = renderableCount;
            bestScene = sceneCandidate;
        }
    });

    return { bestScene, bestCount };
}

loader.load(
    modelUrl,
    (gltf) => {
        const { bestScene, bestCount } = pickBestScene(gltf);
        const model = bestScene;
        scene.add(model);

        let meshCount = 0;
        let renderableCount = 0;
        model.traverse((obj) => {
            if (!(obj.isMesh || obj.isLine || obj.isPoints)) {
                return;
            }

            renderableCount += 1;

            if (!obj.isMesh) {
                return;
            }

            meshCount += 1;
            obj.visible = true;

            if (obj.geometry && !obj.geometry.attributes.normal) {
                obj.geometry.computeVertexNormals();
            }

            const materials = Array.isArray(obj.material) ? obj.material : [obj.material];
            materials.forEach((mat) => {
                if (!mat) {
                    return;
                }
                mat.transparent = false;
                mat.opacity = 1;
                mat.side = THREE.DoubleSide;
                mat.needsUpdate = true;
            });
        });

        console.log(`Model loaded from ${modelUrl}`);
        console.log(`Best scene renderables: ${bestCount}`);
        console.log(`Renderable count in selected scene: ${renderableCount}`);
        console.log(`Mesh count: ${meshCount}`);

        // Normalize model position/scale and frame camera to ensure visibility.
        const box = new THREE.Box3().setFromObject(model);
        const center = box.getCenter(new THREE.Vector3());
        const size = box.getSize(new THREE.Vector3());
        const maxDim = Math.max(size.x, size.y, size.z);

        console.log("Model bounds size:", size);
        console.log("Model bounds center:", center);

        if (!Number.isFinite(maxDim) || maxDim === 0) {
            console.warn("Model has empty bounds. Showing debug placeholder mesh.");
            const debugMesh = new THREE.Mesh(
                new THREE.BoxGeometry(1, 1, 1),
                new THREE.MeshStandardMaterial({ color: 0xff6644, wireframe: true })
            );
            scene.add(debugMesh);
            return;
        }

        const targetSize = 2;
        const scale = targetSize / maxDim;
        model.scale.setScalar(scale);

        const scaledBox = new THREE.Box3().setFromObject(model);
        const scaledCenter = scaledBox.getCenter(new THREE.Vector3());

        // Keep model centered on X/Z, but place its base on the grid (Y = 0).
        model.position.x -= scaledCenter.x;
        model.position.z -= scaledCenter.z;
        model.position.y -= scaledBox.min.y;

        const anchoredBox = new THREE.Box3().setFromObject(model);

        const sphere = new THREE.Sphere();
        anchoredBox.getBoundingSphere(sphere);
        const radius = Math.max(sphere.radius, 0.5);
        const distance = radius * 2.5;

        camera.position.set(distance, radius, distance);
        camera.lookAt(0, 0, 0);
        controls.target.set(0, 0, 0);
        controls.minDistance = radius * 0.2;
        controls.maxDistance = radius * 20;
        controls.update();
    },
    (xhr) => {
        if (xhr.total) {
            const percent = ((xhr.loaded / xhr.total) * 100).toFixed(1);
            console.log(`Loading model: ${percent}%`);
        }
    },
    (error) => {
        console.error(`Failed to load model from ${modelUrl}:`, error);
    }
);

// The "Engine" loop
function animate() {
    requestAnimationFrame(animate);
    controls.update();
    renderer.render(scene, camera);
}

window.addEventListener("resize", () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
});

animate();
