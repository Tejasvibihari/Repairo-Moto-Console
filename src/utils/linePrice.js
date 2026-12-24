// One meaning of a line discount, the same as on the server (server/Utils/itemPrice.js):
//   'Percentage' = percent off, 'Flat' = rupees off the whole line, effectivePrice = final price of ONE unit.
const num = (v) => { const n = Number(v); return Number.isFinite(n) ? n : 0; };

export const unitPrice = (item) => {
    const price = num(item?.price);
    const off = num(item?.discountPrice);
    if (!off) return num(item?.effectivePrice) || price;
    // Old bills saved the discount itself as the final price
    if (num(item.effectivePrice) && num(item.effectivePrice) !== off) return num(item.effectivePrice);
    if (/^percent/i.test(item.discountType || '')) return Math.max(0, price * (1 - Math.min(off, 100) / 100));
    return Math.max(0, price - off / Math.max(1, num(item.quantity) || 1));
};

export const isDiscounted = (item) => unitPrice(item) < num(item?.price);
