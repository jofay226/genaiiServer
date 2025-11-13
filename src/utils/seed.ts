import { faker } from "@faker-js/faker";
import prisma from "./prismaConfig.ts";

const cities = [
  { city: "New York", state: "NY" },
  { city: "Los Angeles", state: "CA" },
  { city: "Chicago", state: "IL" },
  { city: "Houston", state: "TX" },
  { city: "Phoenix", state: "AZ" },
  { city: "Philadelphia", state: "PA" },
  { city: "San Antonio", state: "TX" },
  { city: "San Diego", state: "CA" },
  { city: "Dallas", state: "TX" },
  { city: "San Jose", state: "CA" },
  { city: "Austin", state: "TX" },
  { city: "Jacksonville", state: "FL" },
  { city: "Fort Worth", state: "TX" },
  { city: "Columbus", state: "OH" },
  { city: "Charlotte", state: "NC" },
  { city: "San Francisco", state: "CA" },
  { city: "Indianapolis", state: "IN" },
  { city: "Seattle", state: "WA" },
  { city: "Denver", state: "CO" },
  { city: "Washington", state: "DC" },
];

const propertyTypes = ["Apartment", "Condo", "House", "Townhouse"];

async function main() {
  const batchSize = 500; 

  await prisma.listing.deleteMany({});


    const listings = Array.from({ length: batchSize }).map(() => {
      const c = cities[Math.floor(Math.random() * cities.length)];
      const bedrooms = faker.number.int({ min: 1, max: 5 });
      const bathrooms = faker.number.int({ min: 1, max: 4 });
      const size = faker.number.int({ min: 400, max: 6000 });
      const base = size * (50 + Math.random() * 300);
      const price = Math.round(base + faker.number.int({ min: -20000, max: 20000 }));

      return {
        city: c.city,
        state: c.state,
        zipcode: faker.location.zipCode(c.state),
        propertyType: propertyTypes[Math.floor(Math.random() * propertyTypes.length)],
        bedrooms,
        bathrooms,
        sizeSqft: size,
        price,
        dateListed: faker.date.between({ from: "2024-01-01", to: new Date() }),
      };
    });

    await prisma.listing.createMany({
      data: listings,
    });


  
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });