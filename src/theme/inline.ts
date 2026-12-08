// Server-safe part of the theme: the storage key and the script the root
// layout runs before the first paint (same computation as theme.ts).
export const THEME_KEY = "winerr-theme";

export const THEME_INLINE = `(function(){var t=null;try{t=localStorage.getItem('${THEME_KEY}')}catch(e){}if(t!=='light'&&t!=='dark')t=matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light';document.documentElement.dataset.theme=t;var m=document.querySelectorAll('meta[name="theme-color"]');for(var i=0;i<m.length;i++)m[i].setAttribute('content',t==='dark'?'#000000':'#ffffff')})()`;
