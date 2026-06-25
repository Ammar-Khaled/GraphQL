import { GraphQLSchema, GraphQLObjectType, GraphQLString, GraphQLFloat, GraphQLList, GraphQLID, GraphQLError, GraphQLNonNull } from "graphql"
import { User, Company } from "./db/models.js";

const companyType = new GraphQLObjectType({
    name: "company",
    fields: () => ({
        id: { type: GraphQLID },
        name: { type: GraphQLString },
        address: { type: GraphQLString },
        users: {
            type: new GraphQLList(userType),
            resolve: async (parent, args, context) => {
                return await context.companyUsersLoader.load(parent._id.toString());
            }
        }
    })
})


const userType = new GraphQLObjectType({
    name: "user",
    fields: () => ({
        id: { type: GraphQLID },
        name: { type: GraphQLString },
        email: { type: GraphQLString },
        age: { type: GraphQLFloat },
        companies: {
            type: new GraphQLList(companyType),
            resolve: async (parent, args, context) => {
                const companyLoader = context.companyLoader;
                if (!parent.companies || parent.companies.length === 0) {
                    return [];
                }
                return await companyLoader.loadMany(parent.companies.map(c => c.toString()));
            }
        },
    })
})

const schema = new GraphQLSchema({
    query: new GraphQLObjectType({
        name: "query_test",
        fields: {
            users: {
                type: new GraphQLList(userType),
                resolve: async () => {
                    return await User.find();
                }
            },
            user: {
                type: userType,
                args: { id: { type: new GraphQLNonNull(GraphQLID) } },
                resolve: async (parent, args) => {
                    return await User.findById(args.id);
                }
            },
            companies: {
                type: new GraphQLList(companyType),
                resolve: async () => {
                    return await Company.find();
                }
            },
            company: {
                type: companyType,
                args: { id: { type: new GraphQLNonNull(GraphQLID) } },
                resolve: async (parent, args) => {
                    return await Company.findById(args.id);
                }
            }
        }
    }),
    mutation: new GraphQLObjectType({
        name: "mutation_test",
        fields: {
            createUser: {
                type: userType,
                args: {
                    name: { type: new GraphQLNonNull(GraphQLString) },
                    email: { type: GraphQLString },
                    age: { type: GraphQLFloat },
                    companies: { type: new GraphQLList(GraphQLID) }
                },
                resolve: async (parent, args) => {
                    if (args.companies && args.companies.length > 0) {
                        const companies = await Company.find({ _id: { $in: args.companies } });
                        if (companies.length !== args.companies.length) {
                            throw new GraphQLError("One or more companies not found");
                        }
                    }
                    return await User.create(args);
                }
            },
            updateUser: {
                type: userType,
                args: {
                    id: { type: new GraphQLNonNull(GraphQLID) },
                    name: { type: GraphQLString },
                    email: { type: GraphQLString },
                    age: { type: GraphQLFloat },
                    companies: { type: new GraphQLList(GraphQLID) }
                },
                resolve: async (parent, args) => {
                    const updateData = { ...args };
                    delete updateData.id;
                    if (args.companies && args.companies.length > 0) {
                        const companies = await Company.find({ _id: { $in: args.companies } });
                        if (companies.length !== args.companies.length) {
                            throw new GraphQLError("One or more companies not found");
                        }
                    }
                    return await User.findByIdAndUpdate(args.id, updateData, { new: true });
                }
            },
            deleteUser: {
                type: userType,
                args: {
                    id: { type: new GraphQLNonNull(GraphQLID) }
                },
                resolve: async (parent, args) => {
                    return await User.findByIdAndDelete(args.id);
                }
            },
            createCompany: {
                type: companyType,
                args: {
                    name: { type: new GraphQLNonNull(GraphQLString) },
                    address: { type: GraphQLString }
                },
                resolve: async (parent, args) => {
                    return await Company.create(args);
                }
            },
            updateCompany: {
                type: companyType,
                args: {
                    id: { type: new GraphQLNonNull(GraphQLID) },
                    name: { type: GraphQLString },
                    address: { type: GraphQLString }
                },
                resolve: async (parent, args) => {
                    const updateData = { ...args };
                    delete updateData.id;
                    return await Company.findByIdAndUpdate(args.id, updateData, { new: true });
                }
            },
            deleteCompany: {
                type: companyType,
                args: {
                    id: { type: new GraphQLNonNull(GraphQLID) }
                },
                resolve: async (parent, args) => {
                    // Clean up references to this company in users
                    await User.updateMany(
                        { companies: args.id },
                        { $pull: { companies: args.id } }
                    );
                    return await Company.findByIdAndDelete(args.id);
                }
            }
        }
    })
})

export default schema;