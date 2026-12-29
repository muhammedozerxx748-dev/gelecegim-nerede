// YouTube IFrame Player API, oynatma durumunu gerçek oynatıcı olaylarından alır.
let apiPromise;

export function loadYouTubePlayerApi() {
  if (globalThis.YT?.Player) return Promise.resolve(globalThis.YT);
  if (apiPromise) return apiPromise;

  apiPromise = new Promise((resolve, reject) => {
    const previousReady = globalThis.onYouTubeIframeAPIReady;
    const timeout = setTimeout(() => {
      apiPromise = null;
      reject(new Error('YouTube oynatıcı bağlantısı kurulamadı.'));
    }, 15000);
    globalThis.onYouTubeIframeAPIReady = () => {
      clearTimeout(timeout);
      if (typeof previousReady === 'function') previousReady();
      resolve(globalThis.YT);
    };
    const script = document.createElement('script');
    script.src = 'https://www.youtube.com/iframe_api';
    script.onerror = () => {
      clearTimeout(timeout);
      apiPromise = null;
      script.remove();
      reject(new Error('YouTube oynatıcı yüklenemedi.'));
    };
    document.head.append(script);
  });
  return apiPromise;
}
