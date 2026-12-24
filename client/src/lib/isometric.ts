/** the floor seen from above at 30°: whatever is drawn flat inside lies on it */
export const LYING = 'matrix(0.866 0.5 -0.866 0.5 0 0)'

/** where a point of the floor falls on the drawing */
export const onFloor = (x: number, y: number) => `translate(${0.866 * (x - y)} ${0.5 * (x + y)})`
