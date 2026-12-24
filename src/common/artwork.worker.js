/* global globalThis */
import { bakeSky } from './bakeSky';
import { bakeStream } from './bakeStream';

globalThis.onmessage = ({data:{id,kind,args}}) => {
    const render = kind === 'sky' ? bakeSky : bakeStream;
    const images = [];
    const result = render(...args).map(item => {
        if (!(item instanceof OffscreenCanvas)) return item;
        const bitmap = item.transferToImageBitmap();
        images.push(bitmap);
        return bitmap;
    });
    globalThis.postMessage({id,result},images);
};
