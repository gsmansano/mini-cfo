import { Hono } from 'hono';
import { fetchCategories } from '../db/client';
export const categoriesRoute = new Hono();
categoriesRoute.get('/', async (c) => {
    const user = c.get('user');
    const categories = await fetchCategories(user.businessId);
    return c.json(categories);
});
