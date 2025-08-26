import {set, get} from 'idb-keyval'

const MenuKey = "resturant-menu"

export async function cacheMenu(menuData) {
    
    await set(MenuKey, menuData)
}
export async function getCachedMenu() {
    return await get(MenuKey)
}