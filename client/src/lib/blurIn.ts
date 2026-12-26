export function blurIn(video: HTMLVideoElement) {
  video.classList.add('is-arriving')
  video.addEventListener('loadeddata', () => video.classList.remove('is-arriving'), { once: true })
}
