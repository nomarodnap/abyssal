# Hybrid rendering pipeline (WebGL2, 2D Canvas, and SVG)

We will render ABYSSAL across three specialized visual layers—a WebGL2 GLSL shader canvas for real-time water caustics, depth-reactive fog, volumetric spotlight illumination, and sonar distortion; an HTML5 2D Canvas for marine snow particles; and interactive DOM/SVG for bioluminescent **Specimens** and instrumentation—rather than using a full 3D engine or pure 2D Canvas. This keeps the bundle light, preserves crisp DOM accessibility and vector precision for interactive species anatomy, and still delivers authentic fluid optics and lighting in the dark zones.

## Considered Options

- **Three.js / WebGL 3D scene**: Rejected because a full 3D scene graph adds heavy bundle weight and complicates crisp editorial typography and accessible interactive SVG callouts for what is fundamentally a 2.5D vertical descent.
- **Pure 2D Canvas + CSS filters**: Rejected because realistic water caustics and concentric sonar refraction ripples are either prohibitively slow on CPU or visually flat without fragment shaders.
