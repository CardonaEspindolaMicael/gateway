import { RemoteGraphQLDataSource } from '@apollo/gateway';
import {
  Module,
  BadRequestException,
  HttpStatus,
  HttpException,
  UnauthorizedException,
  MiddlewareConsumer,
} from '@nestjs/common';
import { IntrospectAndCompose } from '@apollo/gateway';
import { ApolloGatewayDriver, ApolloGatewayDriverConfig } from '@nestjs/apollo';
import { GraphQLModule } from '@nestjs/graphql';
import { verify, decode } from 'jsonwebtoken';
import { graphqlUploadExpress } from 'graphql-upload-minimal';

import { INVALID_AUTH_TOKEN, INVALID_BEARER_TOKEN } from './app.constants';

const getToken = (authToken: string): string => {
  const match = authToken.match(/^Bearer (.*)$/);
  if (!match || match.length < 2) {
    throw new HttpException(
      { message: INVALID_BEARER_TOKEN },
      HttpStatus.UNAUTHORIZED,
    );
  }
  return match[1];
};

const decodeToken = (tokenString: string) => {
  // Use the EXACT same secret as your auth service
  const secret = process.env.JWT_SECRET;
  
  if (!secret) {
    throw new HttpException(
      { message: 'JWT secret is not configured' },
      HttpStatus.INTERNAL_SERVER_ERROR,
    );
  }


  try {
    const decoded = verify(tokenString, secret, {
      algorithms: ['HS256'], // ← Match the algorithm
    });
    
    return decoded;
  } catch (error) {
    console.error('JWT Verification Error:', error.message);
    throw new HttpException(
      { message: `${INVALID_AUTH_TOKEN}: ${error.message}` },
      HttpStatus.UNAUTHORIZED,
    );
  }
};

const handleAuth = ({ req }) => {
  try {

    if (req.headers.authorization) {

      const token = getToken(req.headers.authorization);
 
      const decoded: any = decodeToken(token);

      console.log(decoded.userId , decoded.permissions, decoded.username);
 
      return {
        userId: decoded.userId,
        permissions: decoded.permissions,
        authorization: `${req.headers.authorization}`,
      };
    }
  } catch (err) {
    throw new UnauthorizedException(
      'User unauthorized with invalid authorization Headers',
    );
  }
};

@Module({
  imports: [
    GraphQLModule.forRoot<ApolloGatewayDriverConfig>({
      server: {
        context: handleAuth,
      },
      driver: ApolloGatewayDriver,
      gateway: {
        buildService: ({ name, url }) => {
          return new RemoteGraphQLDataSource({
            url,
            willSendRequest({ request, context }: any) {
              request.http.headers.set('userId', context.userId);
              // for now pass authorization also
              request.http.headers.set('authorization', context.authorization);
              request.http.headers.set('permissions', context.permissions);
            },
          });
        },
        supergraphSdl: new IntrospectAndCompose({
          subgraphs: [
            { name: 'User', url: 'https://auth-service-production-b572.up.railway.app/graphql' },
            { name: 'Expenses', url: 'https://jellyfish-app-dby2r.ondigitalocean.app/graphql' },
            { name: 'Machines', url: 'https://stingray-app-2-yshka.ondigitalocean.app/graphql' },
            { name: 'Agents', url: 'https://goldfish-app-e3jrj.ondigitalocean.app/graphql' },
            { name: 'notifications', url: 'https://seal-app-44emn.ondigitalocean.app/graphql' },

          ],
        }),
      },
    }),
  ],
})
export class AppModule {
  configure(consumer: MiddlewareConsumer) {
    consumer.apply(graphqlUploadExpress()).forRoutes('graphql');
  }
}