# MevaPlus - Resturant POS SYSTEM



## Known bugs
### Prisma
- The category and dishes are not specific to the business. They don't have relation with business id

### Main Functionality
- The selected in menu are also selected into cart drawer
- There is no joint order [If a group of people want a joint table]

## Things to change on production
 - When creating the order the defualt must be pending but for the sake of testing the addOns feature I made it dine_in 
 - There should be a rate limiting for auth 
 