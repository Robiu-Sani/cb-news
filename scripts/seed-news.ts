import { randomBytes, scryptSync } from "node:crypto";
import mongoose from "mongoose";

import { connectToDatabase } from "@/lib/mongodb";
import { Category } from "@/models/category";
import { News } from "@/models/news";
import { User } from "@/models/user";

const stories = [
  {
    slug: "dhaka-rooftop-gardens-bring-green-space-closer-to-home",
    title: "Dhaka rooftop gardens bring green space closer to home",
    description: "Residents are turning unused rooftops into small gardens that offer shade, fresh herbs and a shared place to unwind.",
    category: "lifestyle",
    image: "photo-1416879595882-3373a0480b5b",
    tags: ["Dhaka", "gardening", "urban life"],
    paragraphs: ["Across dense city neighborhoods, rooftops are becoming useful extensions of the home. A few containers, safe access to water and a plan for strong sunlight can support herbs, seasonal vegetables and flowering plants.", "Gardeners say the biggest gains are often practical: a cooler sitting area, fresh ingredients and time spent with neighbors. Building owners should check roof loading, drainage and safe railings before adding planters.", "Local growing groups can help beginners choose heat-tolerant plants and share composting advice. Small, well-maintained gardens show how modest changes can make urban homes more comfortable."],
  },
  {
    slug: "safer-school-routes-start-with-slower-streets",
    title: "Safer school routes start with slower streets",
    description: "Traffic calming, clear crossings and visible school-zone signs can make the daily journey to class safer for children.",
    category: "education",
    image: "photo-1509062522246-3755977927d7",
    tags: ["schools", "road safety", "families"],
    paragraphs: ["The walk to school is shaped by details that are easy to overlook: parked vehicles that block sight lines, missing pavement and fast turns at busy junctions. Parents and teachers can map these trouble spots with students before proposing changes.", "Raised crossings, better lighting and slower vehicle speeds give drivers more time to notice children. A volunteer crossing team can help during arrival hours, while local authorities handle permanent street design.", "The most useful plans include students with disabilities and families who travel by bus or rickshaw. Regular reviews at the start of each term help schools respond as routes and traffic patterns change."],
  },
  {
    slug: "small-shops-find-new-customers-through-digital-payments",
    title: "Small shops find new customers through digital payments",
    description: "Simple mobile payment options are helping neighborhood retailers serve customers who prefer cashless transactions.",
    category: "business",
    image: "photo-1556742049-0cfed4f6a45d",
    tags: ["small business", "payments", "retail"],
    paragraphs: ["For a neighborhood shop, accepting a digital payment can be as important as keeping popular goods in stock. Customers gain another way to pay, and merchants can keep a clearer record of daily sales.", "Owners still need to compare transaction fees, settlement times and customer support before choosing a provider. A printed payment code should be placed where customers can check the merchant name before confirming a transfer.", "Digital tools work best alongside careful bookkeeping and clear refund policies. Training staff to recognize a completed transaction helps prevent confusion during busy hours."],
  },
  {
    slug: "community-libraries-adapt-to-a-changing-reading-habit",
    title: "Community libraries adapt to a changing reading habit",
    description: "Local libraries are combining quiet reading rooms with study support, children’s activities and access to digital resources.",
    category: "education",
    image: "photo-1507842217343-583bb7270b66",
    tags: ["libraries", "reading", "community"],
    paragraphs: ["A community library can serve many needs beyond lending books. Students use it for a calm place to study, children join reading circles and job seekers look for reliable information online.", "Organizers say opening hours and a welcoming atmosphere matter as much as the size of a collection. Partnerships with schools and local groups can bring in volunteers, new books and practical workshops.", "A balanced program keeps space for quiet reading while making room for activities. Asking visitors what they need is a simple way to make a small library more useful to its neighborhood."],
  },
  {
    slug: "urban-trees-offer-shade-when-cities-plan-for-heat",
    title: "Urban trees offer shade when cities plan for heat",
    description: "Street trees can make walking more comfortable, but lasting shade depends on careful planting and long-term maintenance.",
    category: "politics",
    image: "photo-1441974231531-c6227db76b6e",
    tags: ["climate", "cities", "public space"],
    paragraphs: ["On a hot day, a shaded sidewalk is easier to use than a sunlit stretch of pavement. Trees also soften busy streets and create habitats for birds and insects.", "Planting campaigns succeed when they match species to available space, underground utilities and local conditions. Young trees need watering and protection, while mature trees require regular checks after storms.", "Residents can help by reporting damaged guards and watering newly planted trees during dry spells. City plans that budget for maintenance are more likely to deliver shade that lasts."],
  },
  {
    slug: "local-food-markets-connect-farmers-with-city-buyers",
    title: "Local food markets connect farmers with city buyers",
    description: "Direct market days give growers a place to explain where food comes from and help shoppers compare seasonal produce.",
    category: "industry",
    image: "photo-1542838132-92c53300491e",
    tags: ["agriculture", "markets", "food"],
    paragraphs: ["A local produce market can shorten the distance between farms and households. Shoppers meet growers, ask how crops are raised and find fruits and vegetables that are in season.", "For farmers, a regular market offers a chance to test demand and build relationships with customers. Organizers need to plan clean stalls, reliable transport, fair weighing and clear prices.", "Markets are strongest when they are easy to reach and include a mix of producers. Consistent schedules help households plan and give growers a dependable place to sell."],
  },
  {
    slug: "cycling-groups-encourage-shorter-car-free-city-trips",
    title: "Cycling groups encourage shorter car-free city trips",
    description: "Community rides are introducing new cyclists to practical routes and basic safety checks for everyday journeys.",
    category: "lifestyle",
    image: "photo-1485965120184-e220f721d03e",
    tags: ["cycling", "transport", "health"],
    paragraphs: ["A short ride to a nearby shop or campus can be an approachable way to try cycling in the city. Group rides give beginners a chance to learn route planning and share the road with confidence.", "A working front and rear light, well-adjusted brakes and a helmet that fits are useful starting points. Riders should choose calmer roads where possible and signal turns clearly.", "Community groups can also share maps of repair shops and secure parking. Better connected routes make cycling a more realistic choice for people who want to leave a vehicle at home."],
  },
  {
    slug: "young-makers-turn-repair-skills-into-small-businesses",
    title: "Young makers turn repair skills into small businesses",
    description: "Repair services for phones, appliances and bicycles are giving skilled young people a practical route into self-employment.",
    category: "business",
    image: "photo-1581091226825-a6a2a5aee158",
    tags: ["entrepreneurs", "skills", "repair"],
    paragraphs: ["Repair work can start with a narrow specialty and a reputation for honest advice. Customers value clear estimates, realistic timelines and an explanation of whether a repair is likely to last.", "Training and access to quality tools help technicians handle newer products safely. Keeping records of parts and warranties can set a small service apart from informal competitors.", "Local business groups and vocational programs can connect young technicians with mentors. As more people look to extend the life of everyday goods, reliable repair skills have room to grow."],
  },
  {
    slug: "schools-use-science-clubs-to-make-learning-hands-on",
    title: "Schools use science clubs to make learning hands-on",
    description: "Low-cost experiments and student projects are helping science clubs turn classroom ideas into practical investigation.",
    category: "education",
    image: "photo-1532094349884-543bc11b234d",
    tags: ["science", "students", "learning"],
    paragraphs: ["A science club does not need expensive equipment to help students ask better questions. Simple projects with plants, water filtration or household materials can introduce observation and careful measurement.", "Teachers recommend giving students room to choose a question, record what they see and explain what the results can and cannot show. Safety rules should be clear before any activity begins.", "Sharing projects at a school exhibition gives students practice presenting evidence. It can also help families see science as a set of useful skills rather than a subject confined to textbooks."],
  },
  {
    slug: "coastal-families-prepare-homes-before-monsoon-rains",
    title: "Coastal families prepare homes before monsoon rains",
    description: "Simple household plans, secure documents and early repairs can help families prepare for heavy rain and storm warnings.",
    category: "politics",
    image: "photo-1500375592092-40eb2168fd21",
    tags: ["coastal communities", "weather", "preparedness"],
    paragraphs: ["Preparation begins well before a storm warning. Families can check roofs and drains, identify a safe route to higher ground and agree on a meeting place if they become separated.", "A small emergency kit with drinking water, basic medicine, a torch and copies of important documents can make evacuation easier. Local warning messages should be shared with neighbors who may not have reliable phone access.", "Community volunteers and local authorities play a key role in keeping shelters accessible. Reviewing the plan after each rainy season helps families account for changing needs and routes."],
  },
  {
    slug: "women-led-cooperatives-build-steady-market-for-handmade-goods",
    title: "Women-led cooperatives build a steadier market for handmade goods",
    description: "Shared training and pooled orders are helping women artisans reach buyers while keeping more control over their work.",
    category: "business",
    image: "photo-1452860606245-08befc0ff44b",
    tags: ["women", "cooperatives", "craft"],
    paragraphs: ["When artisans work together, they can coordinate quality, buy materials in larger quantities and take on orders that would be difficult to manage alone. A cooperative also creates a place to share techniques and solve common problems.", "Reliable pricing is important. Members need to account for materials, time, packaging and delivery before agreeing to a sale, especially when working with an intermediary.", "Digital catalogs can introduce products to new customers, but dependable delivery and clear product descriptions help build repeat business. Cooperative models give makers a stronger voice in those decisions."],
  },
  {
    slug: "better-bus-information-can-make-commutes-easier-to-plan",
    title: "Better bus information can make commutes easier to plan",
    description: "Clear route maps, consistent stop names and timely service updates help passengers make better use of public transport.",
    category: "politics",
    image: "photo-1570125909232-eb263c188f7e",
    tags: ["public transport", "commuting", "cities"],
    paragraphs: ["A bus journey is easier to plan when passengers can find a route map before reaching the stop. Consistent stop names and visible signs help new riders understand where to board and when to get off.", "Operators can improve trust by sharing service changes through signs and digital channels. Information should be readable, updated promptly and available to passengers who do not use smartphones.", "Passenger feedback helps identify confusing routes and poorly marked stops. Small improvements to information can make existing services more approachable while larger transport upgrades take time."],
  },
  {
    slug: "community-sports-fields-give-young-people-room-to-play",
    title: "Community sports fields give young people room to play",
    description: "Accessible fields and volunteer coaching can make regular physical activity part of neighborhood life.",
    category: "sports",
    image: "photo-1521412644187-c49fa049e84d",
    tags: ["sports", "youth", "community"],
    paragraphs: ["A nearby field gives children and teenagers a place to be active without traveling far. Regular sessions also create opportunities to learn teamwork, fair play and confidence.", "Volunteer coaches can make programs more welcoming by offering beginner groups and clear schedules. Safe equipment, drinking water and well-maintained surfaces matter for players of every age.", "Community sports work best when girls and boys can participate and when families help shape the program. Shared responsibility can keep a field active through the year."],
  },
  {
    slug: "local-museums-preserve-neighborhood-memories",
    title: "Local museums preserve neighborhood memories",
    description: "Photographs, oral histories and everyday objects can help communities document how local life has changed.",
    category: "entertainment",
    image: "photo-1561214115-f2f134cc4912",
    tags: ["history", "culture", "museums"],
    paragraphs: ["A neighborhood museum can tell stories that rarely appear in national histories. Old photographs, shop signs, household objects and recorded interviews offer a close view of how people lived and worked.", "Curators must record where materials came from and seek permission before displaying personal stories. Community members should be able to correct details and decide how sensitive memories are presented.", "Schools and local groups can contribute research and help keep the collection in use. A small archive becomes more valuable when people can visit, ask questions and add their own knowledge."],
  },
  {
    slug: "reusable-packaging-pilots-test-new-habits-at-local-cafes",
    title: "Reusable packaging pilots test new habits at local cafes",
    description: "Cafe trials are exploring whether deposits and return points can make reusable takeaway containers convenient for customers.",
    category: "industry",
    image: "photo-1495474472287-4d71bcdd2085",
    tags: ["waste reduction", "cafes", "environment"],
    paragraphs: ["Reusable containers can reduce single-use packaging when customers have an easy way to return them. A deposit system gives people a reason to bring a container back, while nearby return points make the process more convenient.", "Cafe teams need simple cleaning procedures and enough containers to handle busy periods. Customers should be told clearly how deposits are collected and refunded.", "A pilot can help businesses learn which container sizes and return locations work. Sharing the results makes it easier for other cafes to decide whether a similar system fits their customers."],
  },
  {
    slug: "digital-literacy-classes-help-adults-use-online-services",
    title: "Digital literacy classes help adults use online services",
    description: "Patient, practical lessons can help adults navigate forms, protect accounts and recognize suspicious messages.",
    category: "technology",
    image: "photo-1516321318423-f06f85e504b3",
    tags: ["digital skills", "online safety", "learning"],
    paragraphs: ["Many everyday services now begin online, yet not everyone has had the chance to learn basic digital skills. Community classes can help adults practice using email, filling out forms and finding trustworthy information.", "Lessons should include account security: using unique passwords, enabling available verification steps and pausing before opening unexpected links. Learners benefit from trying each task on their own devices.", "A supportive class moves at a steady pace and avoids treating questions as mistakes. Libraries and community centers can offer follow-up help as services change."],
  },
  {
    slug: "urban-wetlands-provide-space-for-birds-and-stormwater",
    title: "Urban wetlands provide space for birds and stormwater",
    description: "Protecting ponds and marshy areas can support wildlife while giving rainwater more room to collect naturally.",
    category: "politics",
    image: "photo-1470071459604-3b5ec3a7fe05",
    tags: ["wetlands", "wildlife", "environment"],
    paragraphs: ["Wetlands in and around cities are valuable living spaces. Seasonal pools attract birds and other wildlife, while open ground can hold rainwater that might otherwise rush into streets.", "Filling or polluting these areas can remove both habitat and natural drainage. Community monitoring helps identify litter, blocked channels and changes in water quality that need attention.", "Urban plans can protect wetlands by recognizing them early and keeping construction away from sensitive edges. Public paths and signs can help residents enjoy these areas while respecting wildlife."],
  },
  {
    slug: "independent-bookshops-create-gathering-places-for-readers",
    title: "Independent bookshops create gathering places for readers",
    description: "Reading events, thoughtful recommendations and school partnerships help small bookshops become neighborhood meeting points.",
    category: "entertainment",
    image: "photo-1507842217343-583bb7270b66",
    tags: ["books", "culture", "small business"],
    paragraphs: ["An independent bookshop offers something a list of online titles cannot: a place to browse, ask for advice and discover a writer by chance. Local events can turn that experience into a regular gathering.", "Story hours, book clubs and conversations with authors give readers a reason to return. Shop owners can also work with schools to recommend age-appropriate titles and encourage reading beyond required lists.", "Careful stock choices and community connections help small shops compete. A welcoming space can support both a sustainable business and a stronger reading culture."],
  },
  {
    slug: "bike-repair-workshops-teach-skills-and-keep-cycles-moving",
    title: "Bike repair workshops teach skills and keep cycles moving",
    description: "Hands-on repair sessions help riders learn basic maintenance and make cycling more affordable over time.",
    category: "sports",
    image: "photo-1485965120184-e220f721d03e",
    tags: ["bicycles", "skills", "community"],
    paragraphs: ["A flat tire or loose chain can stop a useful bicycle from being ridden. Community repair workshops teach riders how to handle common problems and when a repair needs a trained mechanic.", "Participants can learn to check tire pressure, inspect brakes and keep a chain clean. Shared tools make these skills available to people who may not own a full repair kit.", "Some workshops also refurbish donated bicycles for students and commuters. Combining practical lessons with affordable parts can keep more cycles on the road."],
  },
  {
    slug: "home-energy-checks-help-households-cut-wasted-electricity",
    title: "Home energy checks help households cut wasted electricity",
    description: "Simple checks of lighting, cooling and appliance habits can reveal ways to use electricity more efficiently at home.",
    category: "industry",
    image: "photo-1473341304170-971dccb5ac1e",
    tags: ["energy", "households", "efficiency"],
    paragraphs: ["Households can often find avoidable electricity use by looking at when lights, fans and appliances are running. Switching off equipment that is not needed and choosing efficient bulbs are straightforward first steps.", "Cooling practices matter in warm weather. Cleaning filters, keeping doors closed and shading direct sunlight can help a room stay comfortable without asking a cooling unit to work as hard.", "A simple monthly note of meter readings can show whether changes are making a difference. Energy efficiency is most useful when advice fits the home and the family's budget."],
  },
];

function makePasswordHash(): string {
  const salt = randomBytes(16).toString("hex");
  const hash = scryptSync(randomBytes(48).toString("hex"), salt, 64).toString("hex");
  return `scrypt$${salt}$${hash}`;
}

async function seedNews(): Promise<void> {
  try {
    await connectToDatabase();
    await Promise.all([Category.init(), User.init(), News.init()]);

    const categorySlugs = [...new Set(stories.map((story) => story.category))];
    const categories = await Category.find({ slug: { $in: categorySlugs }, isActive: true })
      .select("_id slug")
      .lean()
      .exec();
    const categoryIds = new Map(categories.map((category) => [category.slug, category._id]));
    const missing = categorySlugs.filter((slug) => !categoryIds.has(slug));
    if (missing.length) throw new Error(`Missing categories: ${missing.join(", ")}. Run db:seed:categories first.`);

    let author = await User.findOne({ email: "newsdesk@cbnews.local" }).exec();
    if (!author) {
      author = await User.create({
        email: "newsdesk@cbnews.local",
        displayName: "News Desk",
        passwordHash: makePasswordHash(),
        role: "user",
        isActive: false,
      });
    }

    const publishedAt = new Date();
    const operations = stories.map((story) => {
      const imageUrl = `https://images.unsplash.com/${story.image}?auto=format&fit=crop&w=1600&q=85`;
      const paragraphs = story.paragraphs.map((paragraph) => `<p>${paragraph}</p>`).join("");
      const category = categoryIds.get(story.category);
      if (!category) throw new Error(`Missing category id for ${story.category}.`);
      return {
        updateOne: {
          filter: { slug: story.slug },
          update: {
            $setOnInsert: {
              title: story.title,
              slug: story.slug,
              description: story.description,
              content: paragraphs,
              featuredImage: imageUrl,
              gallery: [],
              author: author._id,
              category,
              tags: [...story.tags, "Sample"],
              sourceType: "original",
              status: "published",
              isFeatured: false,
              isBreaking: false,
              isTrending: false,
              isVerified: true,
              language: "en",
              publishedAt,
              views: 0,
              seo: { title: story.title, description: story.description, keywords: story.tags },
            },
          },
          upsert: true,
        },
      };
    });
    const result = await News.bulkWrite(operations, { ordered: true });
    console.info(`News seed complete: ${result.upsertedCount} inserted; ${stories.length - result.upsertedCount} already existed.`);
  } finally {
    await mongoose.disconnect();
  }
}

seedNews().catch((error: unknown) => {
  console.error("News seed failed.", error);
  process.exitCode = 1;
});
