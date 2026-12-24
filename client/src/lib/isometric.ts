/** lays a flat drawing on a floor seen at 30° */
export const LYING = 'matrix(0.866 0.5 -0.866 0.5 0 0)'

export const onFloor = (x: number, y: number) => `translate(${0.866 * (x - y)} ${0.5 * (x + y)})`
