// Original 384 x 216 scene sprite. Coordinates are hand-pencilled native pixels.
const silhouette = "#283239";
const hair = "#503b3d";
const hairLight = "#87574c";
const skin = "#e8b892";
const skinShade = "#ad766a";
const moss = "#628177";
const mossLight = "#89a18c";
const boot = "#58474a";
const scarf = "#c86a54";
const night = "#394e56";
const strap = "#d9ad6e";

export function drawMira(ctx, x, y, time, facing = 1, pose = "idle") {
  const stride = Math.floor(time * 8) % 4;
  const walking = pose === "walk";
  const sitting = pose === "sit";
  const raised = pose === "camera";
  const lift = walking && stride % 2 ? 1 : 0;
  const wink = time % 5.8 > 5.62;
  ctx.save();
  ctx.fillStyle = "#1c273481";
  ctx.fillRect(Math.round(x) - 7, Math.round(y) - 1, 15, 2);
  ctx.fillRect(Math.round(x) - 5, Math.round(y) + 1, 11, 1);
  ctx.translate(Math.round(x), Math.round(y) - lift + (sitting ? 4 : 0));
  ctx.scale(facing, 1);

  const fill = (colour, x0, y0, width, height) => {
    ctx.fillStyle = colour;
    ctx.fillRect(x0, y0, width, height);
  };

  // Mantle, sleeve and scarf overlap where the light catches their folds.
  fill(silhouette, -6, -18, 12, 12);
  fill(moss, -5, -17, 10, 10);
  fill(mossLight, -4, -16, 7, 2);
  fill(mossLight, -5, -14, 3, 5);
  fill(night, 3, -12, 2, 5);
  fill("#435f5c", -4, -8, 8, 1);
  fill(strap, -3, -15, 1, 2);
  fill(strap, -2, -13, 1, 2);
  fill(strap, -1, -11, 1, 2);
  fill(scarf, -4, -18, 9, 3);
  fill("#e48e67", -3, -18, 6, 1);
  fill(scarf, -5, -16, 2, 4);

  // Chin-length bob with asymmetric fringe, ear and one dark eye.
  fill(silhouette, -5, -31, 9, 1);
  fill(silhouette, -7, -30, 13, 10);
  fill(hair, -6, -29, 11, 10);
  fill(hairLight, -5, -29, 8, 1);
  fill(hairLight, -6, -27, 5, 1);
  fill(hair, -7, -23, 5, 4);
  fill(skinShade, -2, -24, 8, 5);
  fill(skin, -1, -25, 6, 5);
  fill(skin, 5, -23, 2, 3);
  fill(hair, -3, -27, 8, 3);
  fill(hair, 2, -25, 3, 1);
  fill("#3a3134", 4, wink ? -22 : -23, wink ? 2 : 1, 1);
  fill("#cf8b76", 5, -21, 2, 1);
  fill(hairLight, -6, -23, 1, 3);
  fill(skinShade, 1, -19, 3, 1);

  if (sitting) {
    fill(silhouette, -4, -8, 12, 4);
    fill(night, -3, -7, 10, 2);
    fill(boot, 6, -6, 2, 3);
    fill(silhouette, 7, -4, 3, 1);
  } else {
    const near = walking ? [0, -2, 0, 2][stride] : 0;
    const far = walking ? [0, 2, 0, -2][stride] : 0;
    fill(night, -3 + far, -7, 3, 5);
    fill(boot, -3 + far, -3, 4, 2);
    fill(silhouette, -3 + far, -1, 4, 1);
    fill(night, 1 + near, -7, 3, 5);
    fill(boot, 1 + near, -3, 5, 2);
    fill(silhouette, 1 + near, -1, 5, 1);
  }

  // An actual observing pose and the camera held in front of the face.
  if (raised || pose === "watch") {
    fill(silhouette, 3, -17, 6, 5);
    fill(mossLight, 4, -16, 5, 3);
    fill(skin, 8, -17, 2, 3);
    fill(silhouette, 7, -21, 6, 5);
    fill("#53696b", 7, -20, 4, 2);
    fill("#94bcb2", 12, -20, 1, 2);
  } else {
    fill(moss, 4, -16, 3, 5);
    fill(skin, 5, -12, 2, 2);
    if (pose === "write") {
      fill("#e1c69d", 6, -13, 4, 3);
      fill("#9e7f6a", 7, -12, 2, 1);
    }
  }
  ctx.restore();
}
