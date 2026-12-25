import { createRuntimeWishStore } from '../lib/wish-store.mjs';
import { createWishHandler } from '../lib/wishes-handler.mjs';

export default createWishHandler(createRuntimeWishStore());
