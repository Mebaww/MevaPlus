# MevaPlus - Resturant POS SYSTEM



## Known bugs
### Prisma
- The category and dishes are not specific to the business. They don't have relation with business id

### Authentication
- It doesn't show snackbar on error handling
- it sometimes redirects to next-auth auto generated login page

### Main Functionality
- The tables UI is a mess
- The category filter needs some work
- The selected in menu are also selected into cart drawer
- There is no joint order [If a group of people want a joint table]


## Things to change on production
 - When creating the order the defualt must be pending but for the sake of testing the addOns feature I made it dine_in 