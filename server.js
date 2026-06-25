import express from 'express';
import { graphqlHTTP } from 'express-graphql';
import connectDB from './db/connect.js';
import schema from './schema.js';
import DataLoader from 'dataloader';
import { Company, User } from './db/models.js';

const app = express();
const port = 3000;

app.use(express.json());

connectDB();

app.use('/graphql', graphqlHTTP((req, res) => {
  const companyLoader = new DataLoader(async (companyIds) => {
    const companies = await Company.find({ _id: { $in: companyIds } });
    return companyIds.map(id => companies.find(c => c.id === id.toString()));
  });

  const companyUsersLoader = new DataLoader(async (companyIds) => {
    const users = await User.find({ companies: { $in: companyIds } });
    const usersByCompany = companyIds.map(id =>
      users.filter(u => u.companies && u.companies.map(c => c.toString()).includes(id.toString()))
    );
    return usersByCompany;
  });

  return {
    schema,
    graphiql: true,
    context: { companyLoader, companyUsersLoader }
  };
}));

app.get('/', (req, res) => {
  res.send('Hello World!');
});

app.listen(port, () => {
  console.log(`Server listening at http://localhost:${port}`);
});
