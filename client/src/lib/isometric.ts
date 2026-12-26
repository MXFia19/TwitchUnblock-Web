/** lays a flat drawing on a floor seen at 30° */
export const LYING = 'matrix(0.866 0.5 -0.866 0.5 0 0)'

export const onFloor = (x: number, y: number) => `translate(${0.866 * (x - y)} ${0.5 * (x + y)})`

// in a 24 px box
export const MARK = {
  moon: 'M20.985 12.486a9 9 0 1 1-9.473-9.472c.405-.022.617.46.402.803a6 6 0 0 0 8.268 8.268c.344-.215.825-.004.803.401Z',
  heart: 'M12 20.5 4.4 13.1A5.1 5.1 0 0 1 11.6 5.8L12 6.2l.4-.4a5.1 5.1 0 0 1 7.2 7.3Z',
}
